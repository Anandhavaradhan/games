package com.emberdash.game;

import android.graphics.Outline;
import android.graphics.Bitmap;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CaptureRequest;
import android.os.SystemClock;
import android.util.Log;
import android.util.Range;
import android.util.Size;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;

import androidx.activity.ComponentActivity;
import androidx.annotation.OptIn;
import androidx.camera.camera2.interop.Camera2CameraInfo;
import androidx.camera.camera2.interop.Camera2Interop;
import androidx.camera.camera2.interop.ExperimentalCamera2Interop;
import androidx.camera.core.CameraInfo;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mediapipe.framework.image.BitmapImageBuilder;
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.core.Delegate;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

/**
 * Camera in, hand landmarks out, with as little waiting as Android allows: a steady
 * frame rate even in a dim room, only the newest frame kept, and a live preview that
 * the camera draws by itself.
 */
class HandCamera {
    private static final String TAG = "EmberDash";
    private static final int TRIES = 12;

    private final ComponentActivity app;
    private final Consumer<String> tell;
    private final FrameLayout box;
    private final PreviewView preview;
    final Overlay overlay;

    private ExecutorService worker = Executors.newSingleThreadExecutor();
    private ProcessCameraProvider provider;
    private boolean wanted;

    // used on the worker thread only
    private HandLandmarker finder;
    private boolean onGpu, settled;
    private final long[] times = new long[TRIES];
    private int tries;
    private long cpuTime, last;

    HandCamera(ComponentActivity app, FrameLayout root, Consumer<String> tell) {
        this.app = app;
        this.tell = tell;
        box = new FrameLayout(app);
        preview = new PreviewView(app);
        preview.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE); // so its corners can be rounded
        preview.setScaleType(PreviewView.ScaleType.FILL_CENTER);
        overlay = new Overlay(app);
        box.addView(preview, new FrameLayout.LayoutParams(-1, -1));
        box.addView(overlay, new FrameLayout.LayoutParams(-1, -1));
        box.setVisibility(View.INVISIBLE);
        box.setClickable(false);
        box.setClipToOutline(true);
        box.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View v, Outline o) {
                float r = 18 * v.getResources().getDisplayMetrics().density;
                o.setRoundRect(0, 0, v.getWidth(), v.getHeight() + (int) r, r); // square at the bottom, where the label is
            }
        });
        root.addView(box, new FrameLayout.LayoutParams(1, 1));
    }

    void place(float x, float y, float w, float h, float k, boolean show) {
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) box.getLayoutParams();
        int W = Math.round(w * k), H = Math.round(h * k), X = Math.round(x * k), Y = Math.round(y * k);
        if (p.width != W || p.height != H || p.leftMargin != X || p.topMargin != Y) {
            p.width = W; p.height = H; p.leftMargin = X; p.topMargin = Y;
            box.setLayoutParams(p);
            box.invalidateOutline();
        }
        box.setVisibility(show && wanted ? View.VISIBLE : View.INVISIBLE);
    }

    void start() {
        wanted = true;
        worker.execute(() -> {
            try {
                if (finder == null) { finder = make(Delegate.CPU); onGpu = false; }
                app.runOnUiThread(this::open);
            } catch (Throwable e) { fail(e); }
        });
    }

    private void fail(Throwable e) {
        Log.e(TAG, "native hand tracking is not available", e);
        app.runOnUiThread(() -> { stop(); tell.accept("failed('Native')"); });
    }

    private HandLandmarker make(Delegate d) {
        return HandLandmarker.createFromOptions(app, HandLandmarker.HandLandmarkerOptions.builder()
                .setBaseOptions(BaseOptions.builder().setModelAssetPath("vendor/mediapipe/hand_landmarker.task").setDelegate(d).build())
                .setRunningMode(RunningMode.VIDEO).setNumHands(1)
                .setMinHandDetectionConfidence(0.5f).setMinHandPresenceConfidence(0.5f).setMinTrackingConfidence(0.4f).build());
    }

    private void open() {
        if (!wanted) return;
        ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(app);
        f.addListener(() -> {
            if (!wanted) return;
            try {
                provider = f.get();
                CameraSelector front = provider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA)
                        ? CameraSelector.DEFAULT_FRONT_CAMERA : CameraSelector.DEFAULT_BACK_CAMERA;
                bind(front);
                tell.accept("ready()");
            } catch (Throwable e) { fail(e); }
        }, ContextCompat.getMainExecutor(app));
    }

    @OptIn(markerClass = ExperimentalCamera2Interop.class)
    private void bind(CameraSelector which) {
        ResolutionSelector small = new ResolutionSelector.Builder().setResolutionStrategy(
                new ResolutionStrategy(new Size(640, 480), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build();
        Preview.Builder p = new Preview.Builder().setResolutionSelector(small);
        ImageAnalysis.Builder a = new ImageAnalysis.Builder().setResolutionSelector(small)
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                .setOutputImageRotationEnabled(true);
        Range<Integer> steady = steady(which);
        if (steady != null) {
            new Camera2Interop.Extender<>(p).setCaptureRequestOption(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, steady);
            new Camera2Interop.Extender<>(a).setCaptureRequestOption(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, steady);
        }
        Preview picture = p.build();
        ImageAnalysis frames = a.build();
        picture.setSurfaceProvider(preview.getSurfaceProvider());
        frames.setAnalyzer(worker, this::look);
        provider.unbindAll();
        provider.bindToLifecycle(app, which, picture, frames);
    }

    /** In dim light a phone drops to 15 frames a second unless told not to. Prefer a floor of 30. */
    @OptIn(markerClass = ExperimentalCamera2Interop.class)
    private Range<Integer> steady(CameraSelector which) {
        try {
            for (CameraInfo i : which.filter(provider.getAvailableCameraInfos())) {
                Range<Integer>[] all = Camera2CameraInfo.from(i).getCameraCharacteristic(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES);
                Range<Integer> best = null;
                if (all != null) for (Range<Integer> r : all) {
                    if (r.getUpper() < 30 || r.getUpper() > 60) continue;
                    if (best == null || r.getLower() > best.getLower() && best.getLower() < 30) best = r;
                }
                return best;
            }
        } catch (Exception e) { Log.w(TAG, "frame rates unknown", e); }
        return null;
    }

    private void look(ImageProxy image) {
        try {
            if (finder == null) return;
            long begin = SystemClock.uptimeMillis();
            long taken = image.getImageInfo().getTimestamp() / 1_000_000;
            // The camera stamps frames on one of two clocks. Use whichever makes sense.
            long age = SystemClock.elapsedRealtime() - taken;
            if (age < 0 || age > 400) age = begin - taken;
            if (age < 0 || age > 400) age = 45;
            Bitmap b = image.toBitmap();
            last = Math.max(last + 1, begin);
            List<List<NormalizedLandmark>> found = finder.detectForVideo(new BitmapImageBuilder(b).build(), last).landmarks();
            long took = SystemClock.uptimeMillis() - begin;
            StringBuilder s = new StringBuilder("hand(");
            if (found.isEmpty()) s.append("null");
            else {
                s.append('[');
                for (NormalizedLandmark m : found.get(0)) s.append(String.format(Locale.ROOT, "%.4f,%.4f,", m.x(), m.y()));
                s.setCharAt(s.length() - 1, ']');
            }
            tell.accept(s.append(',').append((float) b.getWidth() / b.getHeight()).append(',').append(age + took).append(')').toString());
            if (!found.isEmpty()) judge(took);
        } catch (Throwable e) {
            fail(e);
        } finally {
            image.close();
        }
    }

    /** If the processor is too slow to keep up with the camera, see whether the graphics chip is quicker. */
    private void judge(long took) {
        if (settled) return;
        times[tries++] = took;
        if (tries < TRIES) return;
        tries = 0;
        long[] later = Arrays.copyOfRange(times, 4, TRIES);
        Arrays.sort(later);
        long middle = later[later.length / 2];
        if (onGpu) {
            settled = true;
            if (middle >= cpuTime) swap(Delegate.CPU);
        } else {
            cpuTime = middle;
            if (middle <= 26 || !swap(Delegate.GPU)) settled = true;
        }
        Log.i(TAG, (onGpu ? "gpu " : "cpu ") + "now, last measured " + middle + " ms");
    }

    private boolean swap(Delegate d) {
        try {
            HandLandmarker next = make(d);
            finder.close();
            finder = next;
            onGpu = d == Delegate.GPU;
            return true;
        } catch (Throwable e) { Log.w(TAG, "stays put", e); return false; }
    }

    void stop() {
        wanted = false;
        box.setVisibility(View.INVISIBLE);
        if (provider != null) provider.unbindAll();
    }

    void close() {
        stop();
        worker.execute(() -> { if (finder != null) finder.close(); finder = null; });
        worker.shutdown();
    }
}
