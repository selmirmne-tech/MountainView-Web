
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  setPersistence,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { useCallback, useEffect, useRef, useState } from "react";
import { child, get, set, update } from "firebase/database";
import { getToken } from "firebase/messaging";
import { Link, useNavigate } from "react-router-dom";

import { auth, getMessagingSafe } from "../firebase/config";
import { usersRestoran } from "../firebase/refs";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ime, setIme] = useState("");
  const [broj, setBroj] = useState("");
  const [titula, setTitula] = useState("Titula");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [mode, setMode] = useState("login");

  const navigate = useNavigate();
  const requestNotificationPermission = useCallback(async () => {
    try {
      if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        !window.isSecureContext
      ) {
        return "unsupported";
      }

      if (Notification.permission === "default") {
        return await Notification.requestPermission();
      }

      return Notification.permission;
    } catch (error) {
      console.info("Obavještenja nisu dostupna u ovom browseru:", error);
      return "unsupported";
    }
  }, []);

  const saveFCMToken = useCallback(async (uid) => {
    try {
      if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        Notification.permission !== "granted" ||
        !window.isSecureContext ||
        !("serviceWorker" in navigator)
      ) {
        return;
      }

      const [registration, messaging] = await Promise.all([
        navigator.serviceWorker.ready,
        getMessagingSafe(),
      ]);

      if (!messaging) return;

      const token = await getToken(messaging, {
        vapidKey:
          "BHe7nSvVdLbYzSKV1boLUgrj35JH5UrvIdP7HRsMn4E1B4nl19IXlDjiLg-OZHnN1_DmFAgfAX2atjsfdEGD-co",
        serviceWorkerRegistration: registration,
      });

      if (!token) return;

      await update(child(usersRestoran(), uid), { fcmToken: token });
    } catch (error) {
      // FCM nije potreban za prijavu; neki ugrađeni browseri ga ne podržavaju.
      console.info("FCM token nije sačuvan:", error);
    }
  }, []);

  const login = useCallback(
    async (emailToUse = email, passwordToUse = password) => {
      try {
        const normalizedEmail = emailToUse.trim();
        if (!normalizedEmail) {
          alert("Unesite email");
          return;
        }

        const notificationPermission = requestNotificationPermission();

        // Ne prelazimo na memorijsku sesiju: ona se gubi pri zatvaranju taba.
        await setPersistence(auth, browserLocalPersistence);

        const userCred = await signInWithEmailAndPassword(
          auth,
          normalizedEmail,
          passwordToUse
        );
        const uid = userCred.user.uid;
        const snapshot = await get(child(usersRestoran(), uid));

        if (!snapshot.exists()) {
          alert("Korisnik ne postoji u bazi.");
          return;
        }

        const fullUser = { ...snapshot.val(), uid };
        // Lozinka ostaje u Firebase Authenticationu; ne kopiramo je u sesiju browsera.
        delete fullUser.password;
        localStorage.setItem("user", JSON.stringify(fullUser));
        window.dispatchEvent(new Event("user-login"));
        navigate("/dashboard", { replace: true });

        // Token se čuva naknadno i nikada ne blokira prijavu.
        void notificationPermission.then((permission) => {
          if (permission === "granted") return saveFCMToken(uid);
          return undefined;
        });
      } catch (error) {
        console.error("LOGIN ERROR:", error);
        alert("Prijava nije uspjela: " + error.message);
      }
    },
    [email, password, navigate, requestNotificationPermission, saveFCMToken]
  );
  //AUTOLOGIN, FALSE STAVI ZA NORMALNI LOGIN UMJESTO //AUTO_TEST_LOGIN = true
  const AUTO_TEST_LOGIN = false; // false = normalna prijava
const autoLoginStarted = useRef(false);

useEffect(() => {
  if (!AUTO_TEST_LOGIN || autoLoginStarted.current || auth.currentUser) return;

  autoLoginStarted.current = true;
  void login("test@vasrestoran.com", "123456");
}, [login]);
  
  
  

  const register = async () => {
    try {
      const normalizedEmail = email.trim();
      const normalizedPassword = password.trim();
      if (!ime.trim() || !normalizedEmail || !normalizedPassword || !broj.trim()) {
        alert("Popuni sva polja");
        return;
      }

      if (normalizedPassword.length < 6) {
        alert("Lozinka mora imati najmanje 6 znakova");
        return;
      }

      if (!termsAccepted) {
        alert("Molimo prihvatite Uslove korištenja i Politiku privatnosti.");
        return;
      }

      if (titula === "Titula") {
        alert("Izaberi titulu");
        return;
      }

      await setPersistence(auth, browserLocalPersistence);

      const userCred = await createUserWithEmailAndPassword(
        auth,
        normalizedEmail,
        normalizedPassword
      );
      const uid = userCred.user.uid;

      // Usklađena polja profila sa Android User modelom; UID je ključ čvora.
      const newUser = {
        ime: ime.trim(),
        email: normalizedEmail,
        password: normalizedPassword,
        broj: broj.trim(),
        titula,
        fcmToken: null,
      };

      await set(child(usersRestoran(), uid), newUser);
      const sessionUser = { ...newUser, uid };
      delete sessionUser.password;
      localStorage.setItem("user", JSON.stringify(sessionUser));
      window.dispatchEvent(new Event("user-login"));
      navigate("/dashboard", { replace: true });
    } catch (error) {
      console.error("REGISTER ERROR:", error);
      alert("Registracija nije uspjela: " + error.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-black to-neutral-900 px-4">
      <div className="w-full max-w-md rounded-3xl border border-neutral-800 bg-neutral-900 p-6 shadow-xl">
        <div className="mb-6 flex gap-2">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 rounded-2xl py-3 font-semibold transition ${
              mode === "login"
                ? "bg-orange-500 text-black"
                : "bg-neutral-800 text-white"
            }`}
          >
            Login
          </button>

          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 rounded-2xl py-3 font-semibold transition ${
              mode === "register"
                ? "bg-orange-500 text-black"
                : "bg-neutral-800 text-white"
            }`}
          >
            Register
          </button>
        </div>

        {mode === "login" && (
          <div className="space-y-4">
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email"
              className="w-full rounded-2xl bg-neutral-800 p-4 text-white outline-none focus:ring-2 focus:ring-orange-500"
            />

            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
              className="w-full rounded-2xl bg-neutral-800 p-4 text-white outline-none focus:ring-2 focus:ring-orange-500"
            />

            <button
              type="button"
              onClick={() => void login()}
              className="w-full rounded-2xl bg-orange-500 py-4 font-bold text-black transition active:scale-[0.98]"
            >
              LOGIN
            </button>
          </div>
        )}

        {mode === "register" && (
          <div className="space-y-4">
            <input
              type="text"
              autoComplete="name"
              value={ime}
              onChange={(event) => setIme(event.target.value)}
              placeholder="Ime i prezime"
              className="w-full rounded-2xl bg-neutral-800 p-4 text-white outline-none focus:ring-2 focus:ring-green-500"
            />

            <input
              type="tel"
              autoComplete="tel"
              value={broj}
              onChange={(event) => setBroj(event.target.value)}
              placeholder="Broj telefona"
              className="w-full rounded-2xl bg-neutral-800 p-4 text-white outline-none focus:ring-2 focus:ring-green-500"
            />

            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email"
              className="w-full rounded-2xl bg-neutral-800 p-4 text-white outline-none focus:ring-2 focus:ring-green-500"
            />

            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
              className="w-full rounded-2xl bg-neutral-800 p-4 text-white outline-none focus:ring-2 focus:ring-green-500"
            />

            <select
              value={titula}
              onChange={(event) => setTitula(event.target.value)}
              className="w-full rounded-2xl bg-neutral-800 p-4 text-white outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="Titula">Izaberi titulu</option>
              <option value="Konobar">Konobar</option>
              <option value="Kuhinja">Kuhinja</option>
              <option value="Sank">Šank</option>
            </select>

            <div className="flex items-start gap-3 text-sm text-neutral-300">
              <input
                id="register-terms"
                type="checkbox"
                checked={termsAccepted}
                onChange={(event) => setTermsAccepted(event.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-green-500"
              />
              <label htmlFor="register-terms">
                Slažem se sa{" "}
                <Link to="/uslovi" target="_blank" className="text-green-400 underline">
                  Uslovima korištenja
                </Link>
                {" "}i{" "}
                <Link to="/politika" target="_blank" className="text-green-400 underline">
                  Politikom privatnosti
                </Link>
                .
              </label>
            </div>

            <button
              type="button"
              onClick={() => void register()}
              className="w-full rounded-2xl bg-green-500 py-4 font-bold text-black transition active:scale-[0.98]"
            >
              REGISTER
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
