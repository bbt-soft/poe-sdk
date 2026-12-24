extends Control

# Attach to a Control node, add a PoePayClient child, and wire the nodes below.
# Minimal example: buttons call these methods; labels show status/url.

@onready var client: PoePayClient = $PoePayClient
@onready var item_input: LineEdit = $VBox/Item
@onready var amount_input: LineEdit = $VBox/Amount
@onready var user_input: LineEdit = $VBox/User
@onready var status_label: Label = $VBox/Status
@onready var url_label: Label = $VBox/Url

var _payment: Dictionary = {}

func _ready() -> void:
	item_input.text = "gold_sword"
	amount_input.text = "10"
	user_input.text = "12345-67"

func _on_create_pressed() -> void:
	status_label.text = "creating..."
	_payment = await client.create(item_input.text, amount_input.text, user_input.text)
	_render()

func _on_poll_pressed() -> void:
	if _payment.is_empty():
		return
	status_label.text = "polling..."
	_payment = await client.get_payment(_payment.get("pay_id", ""))
	_render()

# Sandbox only.
func _on_simulate_pressed() -> void:
	if _payment.is_empty():
		return
	_payment = await client.simulate(_payment.get("pay_id", ""))
	_render()

func _render() -> void:
	if _payment.has("error"):
		status_label.text = str(_payment["error"])
		return
	status_label.text = "status: %s" % _payment.get("status", "?")
	url_label.text = str(_payment.get("pay_url", ""))
