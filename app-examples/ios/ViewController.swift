import UIKit

/// Minimal iOS (Swift) example. Sandbox only: do not ship the merchant API key
/// in a production app; create payments on your game server instead.
final class ViewController: UIViewController {
    // iOS simulator can reach the host via 127.0.0.1.
    private let baseUrl = "http://127.0.0.1:8090"
    private let apiKey = "sk_test"

    private let itemField = UITextField()
    private let amountField = UITextField()
    private let userField = UITextField()
    private let statusLabel = UILabel()
    private let urlLabel = UILabel()
    private var payId: String?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

        itemField.text = "gold_sword"
        amountField.text = "10"
        userField.text = "12345-67"
        statusLabel.text = "idle"
        statusLabel.numberOfLines = 0
        urlLabel.text = ""
        urlLabel.numberOfLines = 0
        urlLabel.font = .monospacedSystemFont(ofSize: 12, weight: .regular)

        for f in [itemField, amountField, userField] {
            f.borderStyle = .roundedRect
        }

        let create = button("Create payment") { [weak self] in self?.createPayment() }
        let poll = button("Poll status") { [weak self] in
            if let id = self?.payId { self?.pollPayment(id) }
        }
        let simulate = button("Simulate payment (sandbox)") { [weak self] in
            if let id = self?.payId { self?.simulatePayment(id) }
        }
        let open = button("Open pay_url") { [weak self] in
            guard let s = self?.urlLabel.text, let u = URL(string: s) else { return }
            UIApplication.shared.open(u)
        }

        let stack = UIStackView(arrangedSubviews: [
            itemField, amountField, userField, create, poll, simulate, open, statusLabel, urlLabel,
        ])
        stack.axis = .vertical
        stack.spacing = 10
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 20),
            stack.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 20),
            stack.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -20),
        ])
    }

    private func button(_ title: String, _ action: @escaping () -> Void) -> UIButton {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal)
        b.addAction(UIAction { _ in action() }, for: .touchUpInside)
        return b
    }

    private func createPayment() {
        statusLabel.text = "creating..."
        let body: [String: Any] = [
            "item": itemField.text ?? "",
            "amount": amountField.text ?? "",
            "user": userField.text ?? "",
        ]
        request("POST", "/v1/app/pay", body)
    }

    private func pollPayment(_ id: String) {
        statusLabel.text = "polling..."
        request("GET", "/v1/app/pay/\(id)?wait=30s", nil)
    }

    private func simulatePayment(_ id: String) {
        statusLabel.text = "simulating..."
        request("POST", "/v1/sandbox/pay/\(id)/simulate", nil)
    }

    private func request(_ method: String, _ path: String, _ body: [String: Any]?) {
        guard let url = URL(string: baseUrl.trimmingCharacters(in: CharacterSet(charactersIn: "/")) + path) else {
            return
        }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.timeoutInterval = 35
        req.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if let body = body {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try? JSONSerialization.data(withJSONObject: body)
        }
        URLSession.shared.dataTask(with: req) { [weak self] data, resp, error in
            DispatchQueue.main.async {
                if let error = error {
                    self?.statusLabel.text = "error: \(error.localizedDescription)"
                    return
                }
                let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
                let json = data.flatMap {
                    try? JSONSerialization.jsonObject(with: $0) as? [String: Any]
                } ?? [:]
                if !(200...299).contains(code) {
                    self?.statusLabel.text = "HTTP \(code): \(json["error"] ?? "")"
                    return
                }
                self?.payId = json["pay_id"] as? String
                self?.statusLabel.text = "status: \(json["status"] ?? "?")"
                self?.urlLabel.text = json["pay_url"] as? String ?? ""
            }
        }.resume()
    }
}
