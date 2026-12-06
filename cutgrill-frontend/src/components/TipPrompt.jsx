import { useEffect, useRef, useState } from "react";

const money = (cents, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default function TipPrompt({ receipt, dispatch }) {
  const headingRef = useRef(null);
  const [amountText, setAmountText] = useState("");
  const [percentage, setPercentage] = useState(null);
  const amount = Math.round(Number(amountText) * 100);
  const validAmount = Number.isSafeInteger(amount) && amount > 0 && amount <= 100000000;
  const saveTip = (tip) => dispatch({ type: "SAVE_TIP", receiptNumber: receipt.number, amount: tip });
  useEffect(() => { headingRef.current?.focus(); }, []);

  return <section className="demo-tip-screen" aria-labelledby="tip-title" aria-describedby="tip-description">
    <p className="tip-paid-label">SAMPLE PAYMENT COMPLETE</p>
    <h2 id="tip-title" tabIndex={-1} ref={headingRef}>Would you like to add a tip?</h2>
    <p id="tip-description">Your {money(receipt.subtotal, receipt.currency)} {receipt.method.toLowerCase()} payment is complete. A tip is optional.</p>
    <div className="tip-percentages">{[10, 15, 20].map((percent) => <button type="button" key={percent} aria-pressed={percentage === percent} onClick={() => { setPercentage(percent); setAmountText((Math.round(receipt.subtotal * percent / 100) / 100).toFixed(2)); }}><strong>{percent}%</strong><span>{money(Math.round(receipt.subtotal * percent / 100), receipt.currency)}</span></button>)}</div>
    <form onSubmit={(event) => { event.preventDefault(); if (validAmount) saveTip(amount); }}>
      <label>Custom tip ({receipt.currency})<input name="tip" type="number" min="0" max="1000000" step="0.01" placeholder="0.00" value={amountText} onChange={(event) => { setPercentage(null); setAmountText(event.target.value); }} /></label>
      <button type="submit" className="demo-primary demo-full" disabled={!validAmount}>Add {validAmount ? money(amount, receipt.currency) : "a"} tip</button>
    </form>
    <button type="button" className="demo-secondary demo-full tip-skip" onClick={() => saveTip(0)}>No tip — finish checkout</button>
    <p className="tip-customization">Tipping options and this checkout flow can be customized to suit your business.</p>
    <p className="demo-charge-note">Demo only. No real payment or tip is charged.</p>
  </section>;
}
