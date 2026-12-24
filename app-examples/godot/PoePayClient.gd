class_name PoePayClient
extends Node

# Godot 4 client for the PoE App API. Sandbox only: keep the merchant API key on
# your game server in production.

var base_url := "http://127.0.0.1:8090"
var api_key := "sk_test"

var _http: HTTPRequest

func _ready() -> void:
	_http = HTTPRequest.new()
	add_child(_http)

func create(item: String, amount: String, user: String = "") -> Dictionary:
	var body := {"item": item, "amount": amount}
	if not user.is_empty():
		body["user"] = user
	return await _request(HTTPClient.METHOD_POST, "/v1/app/pay", body)

func get_payment(pay_id: String, wait: String = "30s") -> Dictionary:
	var path := "/v1/app/pay/%s" % pay_id.uri_encode()
	if not wait.is_empty():
		path += "?wait=%s" % wait.uri_encode()
	return await _request(HTTPClient.METHOD_GET, path)

# Sandbox only: confirms without touching the chain.
func simulate(pay_id: String) -> Dictionary:
	return await _request(HTTPClient.METHOD_POST,
		"/v1/sandbox/pay/%s/simulate" % pay_id.uri_encode())

func _request(method: int, path: String, body = null) -> Dictionary:
	var headers := PackedStringArray([
		"Authorization: Bearer %s" % api_key,
		"Accept: application/json",
	])
	var payload := ""
	if body != null:
		headers.append("Content-Type: application/json")
		payload = JSON.stringify(body)
	var url := base_url.trim_suffix("/") + path
	var err := _http.request(url, headers, method, payload)
	if err != OK:
		return {"error": "request failed: %s" % err}
	var result: Array = await _http.request_completed
	var code: int = result[1]
	var raw := (result[3] as PackedByteArray).get_string_from_utf8()
	var data = JSON.parse_string(raw)
	if code != 200:
		var msg := "HTTP %d" % code
		if data is Dictionary and data.has("error"):
			msg = str(data["error"])
		return {"error": msg}
	if not (data is Dictionary):
		return {"error": "invalid JSON response"}
	return data
