import { useEffect, useState } from "react";
import { child, get, limitToFirst, onValue, orderByKey, query, update } from "firebase/database";
import { Settings } from "lucide-react";
import { menuData, menuDrinkItems, menuRestoran, ordersRestoran, smjenaRef } from "../firebase/refs";
import * as N from "../firebase/nodes";

const panel = { background: "white", border: "1px solid #e1eae5", borderRadius: 18, padding: 20, boxShadow: "0 6px 20px #173d3109" };

export default function SettingsAdmin() {
  const [menuSettings, setMenuSettings] = useState({ food: true, drinks: true });
  const [menuReady, setMenuReady] = useState(false);
  const [menuBusy, setMenuBusy] = useState(false);
  const [allowShiftChanges, setAllowShiftChanges] = useState(true);
  const [shiftReady, setShiftReady] = useState(false);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const showToast = (text) => {
    setToast(text);
    window.setTimeout(() => setToast(""), 2600);
  };

  useEffect(() => {
    const menuRef = menuRestoran();
    const shiftConfigRef = smjenaRef();
    const available = { food: false, drinks: false };
    const explicit = { food: false, drinks: false };
    const flags = { food: null, drinks: null };
    const resolved = { foodFlag: false, drinksFlag: false, foodPresence: false, drinksPresence: false };
    let menuLoadFailed = false;
    const publishMenuState = () => {
      setMenuSettings({
        food: explicit.food ? flags.food : available.food,
        drinks: explicit.drinks ? flags.drinks : available.drinks,
      });
      const ready = Object.values(resolved).every(Boolean);
      setMenuReady(ready && !menuLoadFailed);
    };
    const listenMenuSource = (source, key, onData) => onValue(source, (snapshot) => {
      onData(snapshot);
      resolved[key] = true;
      publishMenuState();
    }, (error) => {
      resolved[key] = true;
      menuLoadFailed = true;
      setMessage(`Ne mogu učitati postavke menija: ${error.message}`);
      publishMenuState();
    });
    const offFoodFlag = listenMenuSource(child(menuRef, N.MENU_SHOW_FOOD), "foodFlag", (snapshot) => {
      const value = snapshot.val();
      explicit.food = typeof value === "boolean";
      flags.food = explicit.food ? value : null;
    });
    const offDrinksFlag = listenMenuSource(child(menuRef, N.MENU_SHOW_DRINKS), "drinksFlag", (snapshot) => {
      const value = snapshot.val();
      explicit.drinks = typeof value === "boolean";
      flags.drinks = explicit.drinks ? value : null;
    });
    const offFoodPresence = listenMenuSource(query(menuData(), orderByKey(), limitToFirst(1)), "foodPresence", (snapshot) => {
      available.food = snapshot.exists();
    });
    const offDrinksPresence = listenMenuSource(query(menuDrinkItems(), orderByKey(), limitToFirst(1)), "drinksPresence", (snapshot) => {
      available.drinks = snapshot.exists();
    });
    const offShift = onValue(shiftConfigRef, (snapshot) => {
      const value = snapshot.child(N.SMJENA_DOZVOLI_SVIMA).val();
      setAllowShiftChanges(typeof value === "boolean" ? value : value == null || String(value).toLowerCase() === "true");
      setShiftReady(true);
    }, (error) => {
      setShiftReady(true);
      setMessage(`Ne mogu učitati dozvolu za smjene: ${error.message}`);
    });
    return () => { offFoodFlag(); offDrinksFlag(); offFoodPresence(); offDrinksPresence(); offShift(); };
  }, []);

  const changeMenuVisibility = async (key, checked) => {
    if (!menuReady || menuBusy) return;
    const previous = menuSettings;
    setMenuBusy(true);
    setMessage("");
    let checkingOrders = false;
    try {
      if (!checked) {
        checkingOrders = true;
        const activeOrdersSnapshot = await get(ordersRestoran());
        checkingOrders = false;
        if (activeOrdersSnapshot.exists()) {
          showToast("Završite ili obrišite aktivne narudžbe prije isključivanja hrane ili pića.");
          return;
        }
      }

      const next = { ...previous, [key]: checked };
      setMenuSettings(next);
      await update(menuRestoran(), {
        [N.MENU_SHOW_FOOD]: next.food,
        [N.MENU_SHOW_DRINKS]: next.drinks,
      });
      showToast("Promjena je sačuvana.");
    } catch (error) {
      if (checkingOrders) {
        setMessage(`Ne mogu provjeriti aktivne narudžbe: ${error.message}`);
      } else {
        setMenuSettings(previous);
        setMessage(`Postavka menija nije sačuvana: ${error.message}`);
      }
    } finally {
      setMenuBusy(false);
    }
  };

  const changeShiftPermission = async (allow) => {
    if (!shiftReady || shiftBusy || allow === allowShiftChanges) return;
    const previous = allowShiftChanges;
    setAllowShiftChanges(allow);
    setShiftBusy(true);
    setMessage("");
    try {
      await update(smjenaRef(), { [N.SMJENA_DOZVOLI_SVIMA]: allow });
      showToast("Promjena je sačuvana.");
    } catch (error) {
      setAllowShiftChanges(previous);
      setMessage(`Dozvola nije sačuvana: ${error.message}`);
    } finally {
      setShiftBusy(false);
    }
  };

  const optionStyle = { display: "flex", alignItems: "center", gap: 10, minHeight: 42, padding: "8px 10px", border: "1px solid #dce7e1", borderRadius: 11, background: "#fbfdfc", color: "#36584b", fontSize: 14, fontWeight: 700, cursor: "pointer" };

  return (
    <main style={{ minHeight: "100vh", boxSizing: "border-box", padding: "16px clamp(12px, 3vw, 28px) 36px", background: "#f3f6f5", color: "#17231f", fontFamily: "Inter,system-ui,sans-serif" }}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Settings color="#176b55" size={23} /><h1 style={{ margin: 0, fontSize: 24 }}>Podešavanja (admin)</h1></div>
        </header>

        <section style={{ ...panel, marginBottom: 14 }}>
          <h2 style={{ margin: "0 0 5px", color: "#174d3d", fontSize: 18 }}>Prikaz menija za naručivanje</h2>
          <p style={{ margin: "0 0 14px", color: "#687974", fontSize: 13, lineHeight: 1.45 }}>Izaberi da li konobari vide hranu, piće ili oboje.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {[{ key: "food", label: "HRANA" }, { key: "drinks", label: "PIĆE" }].map(({ key, label }) => (
              <label key={key} style={{ ...optionStyle, flex: "1 1 180px", cursor: !menuReady || menuBusy ? "wait" : "pointer", opacity: menuReady ? 1 : .62 }}>
                <input type="checkbox" checked={menuSettings[key]} disabled={!menuReady || menuBusy} onChange={(event) => void changeMenuVisibility(key, event.target.checked)} style={{ width: 18, height: 18, accentColor: "#176b55" }} />
                {label}
              </label>
            ))}
          </div>
        </section>

        <section style={panel}>
          <h2 style={{ margin: "0 0 5px", color: "#174d3d", fontSize: 18 }}>Ko može mijenjati smjenu?</h2>
          <p style={{ margin: "0 0 12px", color: "#687974", fontSize: 13, lineHeight: 1.45 }}>Administrator uvijek može mijenjati smjenu.</p>
          <div style={{ display: "grid", gap: 8 }}>
            <label style={{ ...optionStyle, opacity: shiftReady ? 1 : .62, cursor: shiftReady && !shiftBusy ? "pointer" : "wait" }}>
              <input type="radio" name="shift-permission" checked={allowShiftChanges} disabled={!shiftReady || shiftBusy} onChange={() => void changeShiftPermission(true)} style={{ width: 18, height: 18, accentColor: "#176b55" }} />
              Omogući promjene smjena konobarima
            </label>
            <label style={{ ...optionStyle, opacity: shiftReady ? 1 : .62, cursor: shiftReady && !shiftBusy ? "pointer" : "wait" }}>
              <input type="radio" name="shift-permission" checked={!allowShiftChanges} disabled={!shiftReady || shiftBusy} onChange={() => void changeShiftPermission(false)} style={{ width: 18, height: 18, accentColor: "#176b55" }} />
              Samo Administrator može mijenjati smjenu
            </label>
          </div>
        </section>
        {message && <div role="status" style={{ marginTop: 12, padding: "11px 14px", border: "1px solid #dce7e1", borderRadius: 12, background: "white", color: "#36584b", fontSize: 13 }}>{message}</div>}
      </div>
      {toast && <div role="status" aria-live="polite" style={{ position: "fixed", zIndex: 1000, left: "50%", bottom: 24, transform: "translateX(-50%)", maxWidth: "calc(100vw - 32px)", padding: "12px 18px", borderRadius: 12, background: "#176b55", color: "white", boxShadow: "0 8px 24px #173d3129", fontSize: 14, fontWeight: 750, textAlign: "center" }}>{toast}</div>}
    </main>
  );
}
