package com.emberdash.game;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.view.View;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The lanes, resting height and hand, drawn over the live picture on a 320 by 240 grid. */
class Overlay extends View {
    private static final int[] LINKS = {0, 1, 1, 2, 2, 3, 3, 4, 0, 5, 5, 6, 6, 7, 7, 8, 5, 9, 9, 10, 10, 11, 11, 12, 9, 13, 13, 14, 14, 15, 15, 16, 13, 17, 17, 18, 18, 19, 19, 20, 0, 17};
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private volatile JSONObject now;

    Overlay(Context c) {
        super(c);
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeCap(Paint.Cap.ROUND);
    }

    void set(String json) {
        try { now = new JSONObject(json); } catch (JSONException e) { now = null; }
        postInvalidateOnAnimation();
    }

    private void line(int colour, float width) { line.setColor(colour); line.setStrokeWidth(width); }

    @Override
    protected void onDraw(Canvas c) {
        c.scale(getWidth() / 320f, getHeight() / 240f);
        c.drawColor(0x332B1636);
        JSONObject o = now;
        if (o == null) return;
        if (o.has("l")) {
            float l = (float) o.optDouble("l"), r = (float) o.optDouble("r");
            int lane = o.optInt("lane");
            fill.setColor(0x4D4DF0D0);
            c.drawRect(lane == 0 ? 0 : lane == 1 ? l : r, 0, lane == 0 ? l : lane == 1 ? r : 320, 240, fill);
            line(0xB0FFF6E6, 2);
            c.drawLine(l, 0, l, 240, line);
            c.drawLine(r, 0, r, 240, line);
            line.setPathEffect(new DashPathEffect(new float[]{5, 6}, 0));
            for (String k : new String[]{"up", "down"}) { float y = (float) o.optDouble(k); c.drawLine(0, y, 320, y, line); }
            line.setPathEffect(null);
        }
        JSONArray p = o.optJSONArray("p");
        if (p == null || p.length() < 42) return;
        line(o.optBoolean("fist") ? 0xFFFF4D7D : 0xFFFFB52E, 5);
        for (int i = 0; i < LINKS.length; i += 2) c.drawLine(at(p, LINKS[i] * 2), at(p, LINKS[i] * 2 + 1), at(p, LINKS[i + 1] * 2), at(p, LINKS[i + 1] * 2 + 1), line);
        fill.setColor(0xFFFFF6E6);
        for (int i = 0; i < 42; i += 2) c.drawCircle(at(p, i), at(p, i + 1), 3.4f, fill);
        if (o.has("ring")) {
            float x = (at(p, 0) + at(p, 18)) / 2, y = (at(p, 1) + at(p, 19)) / 2;
            line(0x60FFF6E6, 9);
            c.drawCircle(x, y, 62, line);
            line(0xFF4DF0D0, 9);
            c.drawArc(x - 62, y - 62, x + 62, y + 62, -90, 360 * (float) o.optDouble("ring"), false, line);
        }
    }

    private static float at(JSONArray p, int i) { return (float) p.optDouble(i); }
}
