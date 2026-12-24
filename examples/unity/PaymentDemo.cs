using UnityEngine;

// Attach to any GameObject, press Play, then create a payment and simulate it
// in sandbox mode. This demo uses OnGUI to stay self-contained.
public class PaymentDemo : MonoBehaviour
{
    public string baseUrl = "http://127.0.0.1:8090";
    public string apiKey = "sk_test";
    public string item = "gold_sword";
    public string amount = "10";
    public string user = "12345-67";

    private PoePayClient _client;
    private PoePayClient.PayRequest _payment;
    private string _message = "";
    private bool _busy;

    private void Awake()
    {
        _client = new PoePayClient();
    }

    private void OnGUI()
    {
        GUILayout.BeginArea(new Rect(20, 20, 520, 460), GUI.skin.box);
        GUILayout.Label("PoE Pay - Unity sandbox example");
        baseUrl = Field("App API base", baseUrl);
        apiKey = Field("Sandbox API key", apiKey);
        item = Field("Item", item);
        amount = Field("Amount (PAR)", amount);
        user = Field("User account", user);

        GUI.enabled = !_busy;
        if (GUILayout.Button("Create payment")) StartCoroutine(_client.Create(item, amount, user, SetPayment, SetError));
        if (_payment != null)
        {
            GUILayout.Space(8);
            GUILayout.Label("pay_id: " + _payment.pay_id);
            GUILayout.Label("status: " + _payment.status);
            GUILayout.Label("amount: " + _payment.amount + " " + _payment.currency);
            GUILayout.Label("pay_url: " + _payment.pay_url);
            if (GUILayout.Button("Open pay_url")) Application.OpenURL(_payment.pay_url);
            if (GUILayout.Button("Poll status")) StartCoroutine(_client.Get(_payment.pay_id, SetPayment, SetError));
            if (GUILayout.Button("Simulate payment (sandbox)"))
                StartCoroutine(_client.Simulate(_payment.pay_id, SetPayment, SetError));
        }
        GUI.enabled = true;

        if (!string.IsNullOrEmpty(_message)) GUILayout.Label(_message);
        GUILayout.Space(8);
        GUILayout.Label("Sandbox only: do not ship the merchant API key in a real build.",
            new GUIStyle(GUI.skin.label) { wordWrap = true });
        GUILayout.EndArea();
    }

    private static string Field(string label, string value)
    {
        GUILayout.BeginHorizontal();
        GUILayout.Label(label, GUILayout.Width(130));
        value = GUILayout.TextField(value ?? "");
        GUILayout.EndHorizontal();
        return value;
    }

    private void SetPayment(PoePayClient.PayRequest p)
    {
        _payment = p;
        _message = "";
        _busy = false;
    }

    private void SetError(string err)
    {
        _message = err;
        _busy = false;
    }
}
