import { _decorator, Component, EditBox, Label } from 'cc';
import { PoePayClient, PayRequest } from './PoePayClient';

const { ccclass, property } = _decorator;

// Attach to a node in a Cocos Creator 3.x scene and wire the EditBox/Label
// properties in the inspector. The button handlers are called from the editor.
@ccclass('PaymentDemo')
export class PaymentDemo extends Component {
  @property baseUrl = 'http://127.0.0.1:8090';
  @property apiKey = 'sk_test';
  @property(EditBox) itemInput: EditBox | null = null;
  @property(EditBox) amountInput: EditBox | null = null;
  @property(EditBox) userInput: EditBox | null = null;
  @property(Label) statusLabel: Label | null = null;
  @property(Label) urlLabel: Label | null = null;

  private client!: PoePayClient;
  private payment: PayRequest | null = null;

  start() {
    this.client = new PoePayClient(this.baseUrl, this.apiKey);
  }

  async onCreate() {
    try {
      this.setStatus('creating...');
      this.payment = await this.client.create(
        this.itemInput?.string || 'gold_sword',
        this.amountInput?.string || '10',
        this.userInput?.string || '12345-67',
      );
      this.render();
    } catch (e) {
      this.setStatus(String(e));
    }
  }

  async onPoll() {
    if (!this.payment) return;
    try {
      this.setStatus('waiting...');
      this.payment = await this.client.get(this.payment.pay_id, '30s');
      this.render();
    } catch (e) {
      this.setStatus(String(e));
    }
  }

  // Sandbox only.
  async onSimulate() {
    if (!this.payment) return;
    try {
      this.payment = await this.client.simulate(this.payment.pay_id);
      this.render();
    } catch (e) {
      this.setStatus(String(e));
    }
  }

  private render() {
    if (!this.payment) return;
    this.setStatus(`status: ${this.payment.status} (tx: ${this.payment.tx_hash ?? '-'})`);
    if (this.urlLabel) this.urlLabel.string = this.payment.pay_url;
  }

  private setStatus(text: string) {
    if (this.statusLabel) this.statusLabel.string = text;
  }
}
