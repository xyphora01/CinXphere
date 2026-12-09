import { firebaseConfig } from "./config.js";

const sdkBase = "https://www.gstatic.com/firebasejs/10.12.0";
const byId = (id) => document.getElementById(id);

let auth;
let db;
let authSdk;
let firestore;
let googleProvider;
let readyUserId;
let accountVersion = 0;
let authOperation;
let authReady = false;
let authStartupError = "";
let profileName;
let modalOpener;
let watchlistWrites = Promise.resolve();

const authErrors = {
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/wrong-password": "The email or password is incorrect.",
    "auth/user-not-found": "The email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "This email already has an account. Sign in instead.",
    "auth/weak-password": "Choose a stronger password.",
    "auth/password-does-not-meet-requirements": "Choose a password that meets the account password requirements.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/network-request-failed": "Check your internet connection and try again.",
    "auth/popup-blocked": "Allow pop-ups for CinXphere and try Google sign-in again.",
    "auth/popup-closed-by-user": "The Google sign-in window closed. Try again or sign in with email.",
    "auth/web-storage-unsupported": "Google sign-in needs browser storage. Try opening CinXphere in your main browser.",
    "auth/unauthorized-domain": "Google sign-in is unavailable on this site address. Contact CinXphere support.",
    "auth/operation-not-allowed": "This sign-in method is unavailable. Try another method.",
    "auth/account-exists-with-different-credential": "Use the original sign-in method for this email address."
};

const profileErrors = {
    "permission-denied": "Sign-in succeeded, but CinXphere was denied access to your account profile.",
    "not-found": "Sign-in succeeded, but CinXphere’s account database could not be found.",
    "failed-precondition": "Sign-in succeeded, but CinXphere’s account database is unavailable.",
    "unavailable": "Sign-in succeeded, but the account database could not be reached. Please try again."
};

function showAuthError(message = "") {
    byId("loginError").textContent = message;
    byId("signupError").textContent = message;
}

function setAuthStatus(message = "") {
    for (const id of ["loginStatus", "signupStatus"]) {
        const status = byId(id);
        status.textContent = message;
        status.hidden = !message;
    }
}

function showAuthTab(tab) {
    const signup = tab === "signup";
    byId("tabLogin").classList.toggle("active", !signup);
    byId("tabSignup").classList.toggle("active", signup);
    byId("tabLogin").setAttribute("aria-pressed", String(!signup));
    byId("tabSignup").setAttribute("aria-pressed", String(signup));
    byId("panelLogin").hidden = signup;
    byId("panelSignup").hidden = !signup;
    showAuthError(authStartupError);
    byId(signup ? "tabSignup" : "tabLogin").focus({ preventScroll: true });
}

export function closeAuthModal() {
    const modal = byId("authModal");
    if (!modal.classList.contains("active")) return;
    modal.classList.remove("active");
    modal.inert = true;
    document.documentElement.classList.remove("auth-open");
    for (const input of modal.querySelectorAll('input[autocomplete$="password"]')) {
        input.value = "";
        input.type = "password";
    }
    for (const button of modal.querySelectorAll(".toggle-pw")) {
        button.setAttribute("aria-label", "Show password");
        button.querySelector("i").classList.replace("fa-eye-slash", "fa-eye");
    }
    modalOpener?.focus({ preventScroll: true });
    modalOpener = null;
}

export function openAuthModal(tab = "login") {
    const modal = byId("authModal");
    if (!modal.classList.contains("active")) modalOpener = document.activeElement;
    modal.inert = false;
    modal.classList.add("active");
    document.documentElement.classList.add("auth-open");
    showAuthTab(tab);
}

export function isLoggedIn() {
    return Boolean(readyUserId && auth?.currentUser?.uid === readyUserId);
}

export function getPlaybackProfile() {
    return isLoggedIn() ? "user:" + readyUserId : "guest";
}

async function loadProfile(user) {
    const ref = firestore.doc(db, "users", user.uid);
    const snapshot = await firestore.getDoc(ref);
    const data = snapshot.exists() ? snapshot.data() : await firestore.runTransaction(db, async (transaction) => {
        const current = await transaction.get(ref);
        if (current.exists()) return current.data();
        const created = {
            uid: user.uid,
            displayName: user.displayName || profileName || "CinXphere User",
            email: user.email || "anonymous",
            provider: user.providerData?.[0]?.providerId || "password",
            status: "active",
            createdAt: firestore.serverTimestamp(),
            lastLogin: firestore.serverTimestamp(),
            watchlistSize: 0,
            watchlist: []
        };
        transaction.set(ref, created);
        return created;
    });
    if (data.status === "blocked") return null;

    const displayName = user.displayName || profileName || data.displayName || "";
    const profile = {
        displayName: displayName || "CinXphere User",
        email: user.email || data.email || "anonymous",
        lastLogin: firestore.serverTimestamp()
    };
    if (snapshot.exists()) {
        firestore.updateDoc(ref, profile).catch((error) => console.error("Profile update failed:", error));
    }
    return { displayName, watchlist: Array.isArray(data.watchlist) ? data.watchlist : [] };
}

export function syncWatchlistToFirestore(watchlist) {
    if (!isLoggedIn()) return Promise.resolve();
    const uid = readyUserId;
    const version = accountVersion;
    const snapshot = watchlist.slice();
    const write = watchlistWrites.then(() => {
        if (isLoggedIn() && version === accountVersion) {
            return firestore.updateDoc(firestore.doc(db, "users", uid), {
                watchlistSize: snapshot.length,
                watchlist: snapshot
            });
        }
    });
    watchlistWrites = write.catch(() => {});
    return write;
}

export async function logPlaybackEventToFirestore(movieId, mediaType, title) {
    if (!db) return;
    const user = isLoggedIn() ? auth.currentUser : null;
    try {
        await firestore.addDoc(firestore.collection(db, "playback_events"), {
            movieId: String(movieId),
            mediaType,
            title,
            timestamp: firestore.serverTimestamp(),
            uid: user?.uid || "guest",
            userEmail: user ? user.email || "anonymous" : "guest"
        });
    } catch (error) {
        console.error("Error logging playback event to Firestore:", error);
    }
}

function setBusy(busy) {
    for (const id of ["loginSubmitBtn", "signupSubmitBtn", "googleLoginBtn", "googleSignupBtn"]) {
        byId(id).disabled = busy;
    }
    byId("authModal").setAttribute("aria-busy", String(busy));
}

async function runAuthAction(action) {
    if (authOperation || auth?.currentUser) return;
    if (!authReady) {
        showAuthError("Sign-in is unavailable right now. Check your connection and reload the page.");
        return;
    }

    showAuthError();
    setAuthStatus("Waiting for sign-in…");
    setBusy(true);
    try {
        authOperation = action();
        await authOperation;
    } catch (error) {
        setAuthStatus();
        setBusy(false);
        if (error.code !== "auth/cancelled-popup-request") {
            console.error("Sign-in failed:", error);
            showAuthError(authErrors[error.code] || "Sign-in could not be completed. Please try again.");
        }
    } finally {
        authOperation = null;
    }
}

export async function initAuth(onWatchlistSynced) {
    const modal = byId("authModal");
    const loginNav = byId("loginNavBtn");
    const avatar = byId("userAvatarCircle");
    const avatarMenu = byId("userAvatarMenu");
    const dropdown = byId("avatarDropdown");
    const loginForm = byId("loginForm");
    const signupForm = byId("signupForm");
    function toggleAccountMenu(open) {
        avatarMenu.classList.toggle("open", open);
        avatar.setAttribute("aria-expanded", String(open));
        dropdown.inert = !open;
    }

    function renderAccount(user, displayName = "") {
        loginNav.style.display = user ? "none" : "";
        avatarMenu.style.display = user ? "flex" : "none";
        if (user) {
            const initial = (displayName || user.email || "U").charAt(0).toUpperCase();
            avatar.textContent = initial;
            byId("avatarDropdownIcon").textContent = initial;
            byId("avatarDropdownName").textContent = displayName || "User";
            byId("avatarDropdownEmail").textContent = user.email || "";
        } else {
            toggleAccountMenu(false);
        }
    }

    loginNav.onclick = () => openAuthModal();
    byId("authCloseBtn").onclick = closeAuthModal;
    modal.addEventListener("click", (event) => {
        if (event.target === modal) closeAuthModal();
    });
    byId("tabLogin").onclick = () => showAuthTab("login");
    byId("tabSignup").onclick = () => showAuthTab("signup");
    byId("goToLogin").onclick = (event) => {
        event.preventDefault();
        showAuthTab("login");
    };
    byId("goToSignup").onclick = (event) => {
        event.preventDefault();
        showAuthTab("signup");
    };

    for (const button of modal.querySelectorAll(".toggle-pw")) {
        button.onclick = () => {
            const input = byId(button.dataset.target);
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            button.setAttribute("aria-label", show ? "Hide password" : "Show password");
            button.querySelector("i").classList.toggle("fa-eye", !show);
            button.querySelector("i").classList.toggle("fa-eye-slash", show);
        };
    }

    loginForm.onsubmit = (event) => {
        event.preventDefault();
        runAuthAction(() => authSdk.signInWithEmailAndPassword(
            auth, byId("loginEmail").value.trim(), byId("loginPassword").value
        ));
    };
    signupForm.onsubmit = (event) => {
        event.preventDefault();
        const name = byId("signupName").value.trim();
        const email = byId("signupEmail").value.trim();
        const password = byId("signupPassword").value;
        if (!name || password !== byId("signupConfirmPassword").value) {
            showAuthError(name ? "Passwords do not match." : "Enter your name.");
            return;
        }

        runAuthAction(async () => {
            const credential = await authSdk.createUserWithEmailAndPassword(auth, email, password);
            profileName = name;
            try {
                await authSdk.updateProfile(credential.user, { displayName: name });
            } catch (error) {
                console.error("Could not update the Firebase display name:", error);
            }
        });
    };
    byId("googleLoginBtn").onclick = byId("googleSignupBtn").onclick =
        () => runAuthAction(() => authSdk.signInWithPopup(auth, googleProvider));

    avatar.onclick = () => toggleAccountMenu(!avatarMenu.classList.contains("open"));
    byId("dropdownMyList").onclick = () => {
        toggleAccountMenu(false);
        byId("navMyList").click();
    };
    byId("dropdownSignOut").onclick = async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            await authSdk.signOut(auth);
        } catch (error) {
            console.error("Sign-out failed:", error);
            alert("Sign-out could not be completed. Please try again.");
        } finally {
            button.disabled = false;
        }
    };
    document.addEventListener("click", (event) => {
        if (!avatarMenu.contains(event.target)) toggleAccountMenu(false);
    });
    document.addEventListener("keydown", (event) => {
        if (modal.classList.contains("active")) {
            if (event.key === "Escape") {
                closeAuthModal();
            } else if (event.key === "Tab") {
                const controls = [...modal.querySelectorAll("button, input, a[href]")]
                    .filter((element) => !element.disabled && element.getClientRects().length);
                const first = controls[0];
                const last = controls.at(-1);
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last?.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first?.focus();
                }
            }
        } else if (event.key === "Escape" && avatarMenu.classList.contains("open")) {
            toggleAccountMenu(false);
            avatar.focus();
        }
    });

    setAuthStatus("Connecting to sign-in…");
    setBusy(true);
    try {
        const [appSdk, authModule, dbModule] = await Promise.all([
            import(sdkBase + "/firebase-app.js"),
            import(sdkBase + "/firebase-auth.js"),
            // Profile and watchlist operations use one-time requests, so no streaming connection is needed.
            import(sdkBase + "/firebase-firestore-lite.js")
        ]);
        authSdk = authModule;
        firestore = dbModule;
        const app = appSdk.initializeApp(firebaseConfig);
        auth = authSdk.getAuth(app);
        db = firestore.getFirestore(app);
        googleProvider = new authSdk.GoogleAuthProvider();
        authSdk.onAuthStateChanged(auth, async (user) => {
            const version = ++accountVersion;
            const wasSignedIn = Boolean(readyUserId);
            authReady = true;
            readyUserId = null;
            watchlistWrites = Promise.resolve();
            renderAccount(null);
            onWatchlistSynced?.([]);
            if (!user) {
                profileName = undefined;
                if (byId("navMyList").classList.contains("active")) byId("navHome").click();
                if (wasSignedIn) loginNav.focus({ preventScroll: true });
                setAuthStatus();
                setBusy(false);
                return;
            }

            setAuthStatus("Loading your account…");
            setBusy(true);
            const isCurrent = () => version === accountVersion && auth.currentUser?.uid === user.uid;
            try {
                // Account creation emits an auth event before the display name is saved.
                await authOperation;
                if (!isCurrent()) return;
                const profile = await loadProfile(user);
                if (!isCurrent()) return;
                if (!profile) {
                    await authSdk.signOut(auth);
                    openAuthModal();
                    showAuthError("This account has been blocked by the administrator.");
                    return;
                }
                readyUserId = user.uid;
                onWatchlistSynced?.(profile.watchlist);
                renderAccount(user, profile.displayName);
                const wasOpen = modal.classList.contains("active");
                closeAuthModal();
                loginForm.reset();
                signupForm.reset();
                if (wasOpen) avatar.focus({ preventScroll: true });
            } catch (error) {
                if (!isCurrent()) return;
                console.error("Account setup failed:", error);
                try {
                    await authSdk.signOut(auth);
                } catch (signOutError) {
                    console.error("Could not clear the failed session:", signOutError);
                }
                openAuthModal();
                showAuthError(profileErrors[error.code]
                    || "Sign-in succeeded, but your account profile could not be loaded. Please try again.");
            } finally {
                if (version === accountVersion) {
                    profileName = undefined;
                    setAuthStatus();
                    setBusy(false);
                }
            }
        }, (error) => {
            console.error("Could not restore the account session:", error);
            authReady = false;
            authStartupError = "Sign-in is unavailable right now. Check your connection and reload the page.";
            setAuthStatus();
            setBusy(false);
            showAuthError(authStartupError);
        });
    } catch (error) {
        console.error("CinXphere sign-in failed to start:", error);
        authStartupError = "Sign-in is unavailable right now. Check your connection and reload the page.";
        setAuthStatus();
        setBusy(false);
        showAuthError(authStartupError);
    }
}
