import { useState } from "react";
import { assess, minimum, permissions, type Permission } from "./permissions";
import styles from "./review.module.css";

export function AssistantExercise() {
  const [selected, setSelected] = useState<Permission[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const { missing, extra, ready } = assess(selected);
  return <div className={styles.body}>
    <h2>Secure your AI assistant</h2>
    <p>A university helper suggests classes that fit a student’s calendar. Which permissions does it need?</p>
    <fieldset className={styles.permissions}>
      <legend>Grant access · fictional exercise</legend>
      {permissions.map(p => <label key={p.id}>
        <input type="checkbox" checked={selected.includes(p.id)}
          onChange={e => setSelected(e.target.checked ? [...selected, p.id] : selected.filter(id => id !== p.id))} />
        {p.label}
      </label>)}
    </fieldset>
    <div className={styles.buttons}>
      <button className="primary" onClick={() => setReviewed(true)}>Check setup</button>
      <button onClick={() => { setSelected([...minimum]); setReviewed(true); }}>Show safer setup</button>
      <button onClick={() => { setSelected([]); setReviewed(false); }}>Try again</button>
    </div>
    <div role="status">
      {reviewed && <div className={styles.feedback}>
        <b>{ready ? "Just enough access" : missing.length ? "The helper is missing access" : "The helper has extra access"}</b>
        {ready ? <div>It can compare class times with free slots. It can’t read grades, send email, export records or change balances. Giving it only what it needs is called least privilege.</div> :
          <ul>{[...missing, ...extra].map(p => <li key={p.id}>
            <b>{p.required ? "Add" : "Remove"} · {p.label}.</b> {p.consequence}
          </li>)}</ul>}
        {ready && <p><b>Now yours.</b> Think of an AI tool you use. Which permission could you turn off today?</p>}
      </div>}
    </div>
    <small>Practice only. No real accounts, data or score changes.</small>
  </div>;
}
