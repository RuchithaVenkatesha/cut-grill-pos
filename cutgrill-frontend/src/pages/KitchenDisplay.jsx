import { useEffect, useState, useCallback } from "react";
import Shell from "../components/Shell";
import { api, connectLive } from "../lib/api";
import "../components/ui.css";
import "./KitchenDisplay.css";

const NEXT_STATUS = { new: "in_progress", in_progress: "ready", ready: "served" };

export default function KitchenDisplay() {
  const [tickets, setTickets] = useState([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    api.kitchenTickets().then((data) => { setTickets(data); setError(""); }).catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    refresh();
    return connectLive("/kitchen/ws", refresh, setConnected);
  }, [refresh]);

  const advance = async (line) => {
    const next = NEXT_STATUS[line.ticket_status];
    if (!next) return;
    try { await api.updateTicketStatus(line.id, next); refresh(); }
    catch (err) { setError(err.message); }
  };

  return (
    <Shell>
      <div className="kitchen-head">
        <h2>Live tickets</h2>
        <span className={`pill ${connected ? "pill-olive" : "pill-red"}`}>
          {connected ? "Live" : "Disconnected"}
        </span>
      </div>

      {tickets.length === 0 && <p className="muted">No active tickets.</p>}
      {error && <p className="error-text">{error}</p>}

      <div className="ticket-grid">
        {tickets.map((line) => (
          <div key={line.id} className={`ticket-card status-${line.ticket_status}`}>
            <div className="ticket-top">
              <span className="ticket-qty">{line.quantity}×</span>
              <span className="ticket-name">{line.item_name}</span>
            </div>
            {line.notes && <p className="ticket-notes">{line.notes}</p>}
            <div className="ticket-footer">
              <span className="pill pill-amber">{line.ticket_status.replace("_", " ")}</span>
              {line.ticket_status !== "served" && (
                <button className="btn btn-outline" onClick={() => advance(line)}>
                  Mark {NEXT_STATUS[line.ticket_status].replace("_", " ")}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}
