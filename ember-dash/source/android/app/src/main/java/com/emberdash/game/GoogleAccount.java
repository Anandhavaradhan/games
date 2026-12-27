package com.emberdash.game;

import android.app.Activity;
import android.os.CancellationSignal;
import android.util.Log;

import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

import java.util.function.Consumer;

/** Shows the phone's own Google account picker and hands the page a token for the chosen account. */
class GoogleAccount {
    private final Activity activity;
    private final Consumer<String> tell;

    GoogleAccount(Activity activity, Consumer<String> tell) { this.activity = activity; this.tell = tell; }

    void pick(String webClientId) {
        try {
            GetCredentialRequest ask = new GetCredentialRequest.Builder()
                    .addCredentialOption(new GetSignInWithGoogleOption.Builder(webClientId).build()).build();
            CredentialManager.create(activity).getCredentialAsync(activity, ask, new CancellationSignal(), activity::runOnUiThread,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse answer) { found(answer.getCredential()); }
                        @Override
                        public void onError(GetCredentialException e) {
                            Log.w("EmberDash", "Google sign-in", e);
                            failed(e instanceof GetCredentialCancellationException ? "cancelled"
                                    : e instanceof NoCredentialException ? "none"
                                    : e instanceof GetCredentialProviderConfigurationException ? "missing" : "other");
                        }
                    });
        } catch (RuntimeException e) {
            Log.w("EmberDash", "Google sign-in", e);
            failed("other");
        }
    }

    private void found(Credential c) {
        if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
            tell.accept("token(" + JSONObject.quote(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken()) + ")");
        } else failed("other");
    }

    private void failed(String why) { tell.accept("failed('" + why + "')"); }

    void forget() {
        CredentialManager.create(activity).clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), Runnable::run,
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override
                    public void onResult(Void nothing) { }
                    @Override
                    public void onError(ClearCredentialException e) { Log.w("EmberDash", "Google sign-out", e); }
                });
    }
}
