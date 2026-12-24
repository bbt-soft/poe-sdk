using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

// Minimal Unity client for the PoE App API. Sandbox only: do not ship the merchant
// API key in a production build; create payments on your game server instead.
public class PoePayClient
{
    public string BaseUrl = "http://127.0.0.1:8090";
    public string ApiKey = "sk_test";

    [Serializable]
    public class PayRequest
    {
        public string pay_id;
        public string item;
        public string amount;
        public long amount_raw;
        public string currency;
        public string status;
        public string settle;
        public long payee;
        public string pay_url;
        public string deeplink;
        public string tx_hash;
    }

    [Serializable]
    private class CreatePayBody
    {
        public string item;
        public string amount;
        public string user;
    }

    [Serializable]
    private class ApiError
    {
        public string error;
    }

    public IEnumerator Create(
        string item,
        string amount,
        string user,
        Action<PayRequest> onOk,
        Action<string> onError)
    {
        var body = new CreatePayBody { item = item, amount = amount, user = user };
        var req = new UnityWebRequest(Url("/v1/app/pay"), "POST");
        req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(JsonUtility.ToJson(body)));
        req.downloadHandler = new DownloadHandlerBuffer();
        req.SetRequestHeader("Content-Type", "application/json");
        req.SetRequestHeader("Authorization", "Bearer " + ApiKey);
        yield return Send(req, onOk, onError);
    }

    public IEnumerator Get(string payId, Action<PayRequest> onOk, Action<string> onError)
    {
        var req = UnityWebRequest.Get(Url("/v1/app/pay/" + UnityWebRequest.EscapeURL(payId) + "?wait=30s"));
        req.SetRequestHeader("Authorization", "Bearer " + ApiKey);
        yield return Send(req, onOk, onError);
    }

    // Sandbox only: confirms without touching the chain.
    public IEnumerator Simulate(string payId, Action<PayRequest> onOk, Action<string> onError)
    {
        var req = new UnityWebRequest(
            Url("/v1/sandbox/pay/" + UnityWebRequest.EscapeURL(payId) + "/simulate"), "POST");
        req.uploadHandler = new UploadHandlerRaw(Array.Empty<byte>());
        req.downloadHandler = new DownloadHandlerBuffer();
        req.SetRequestHeader("Authorization", "Bearer " + ApiKey);
        yield return Send(req, onOk, onError);
    }

    private IEnumerator Send(UnityWebRequest req, Action<PayRequest> onOk, Action<string> onError)
    {
        yield return req.SendWebRequest();
        var text = req.downloadHandler != null ? req.downloadHandler.text : "";
        if (req.result != UnityWebRequest.Result.Success)
        {
            var msg = "HTTP " + req.responseCode;
            if (!string.IsNullOrEmpty(text))
            {
                try
                {
                    var e = JsonUtility.FromJson<ApiError>(text);
                    if (e != null && !string.IsNullOrEmpty(e.error)) msg = e.error;
                }
                catch { /* keep HTTP status */ }
            }
            onError?.Invoke(msg);
        }
        else
        {
            try
            {
                onOk?.Invoke(JsonUtility.FromJson<PayRequest>(text));
            }
            catch (Exception e)
            {
                onError?.Invoke("bad JSON: " + e.Message);
            }
        }
        req.Dispose();
    }

    private string Url(string path) => BaseUrl.TrimEnd('/') + path;
}
