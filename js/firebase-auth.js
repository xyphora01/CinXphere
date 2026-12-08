// =========================================================================
// CINXPHERE FIREBASE AUTHENTICATION & FIRESTORE SYNC
// =========================================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut,
    updateProfile,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    addDoc,
    collection,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { firebaseConfig } from "./config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

window.auth = auth;
window.db = db;

async function syncUserProfile(user) {
    if (!user) return;
    const userDocRef = doc(db, "users", user.uid);
    try {
        const docSnap = await getDoc(userDocRef);
        if (!docSnap.exists()) {
            await setDoc(userDocRef, {
                uid: user.uid,
                email: user.email || "anonymous",
                displayName: user.displayName || "CinXphere User",
                provider: user.providerData && user.providerData[0] ? user.providerData[0].providerId : "email",
                status: "active",
                createdAt: serverTimestamp(),
                lastLogin: serverTimestamp(),
                watchlistSize: 0,
                watchlist: []
            });
        } else {
            const userData = docSnap.data();
            if (userData.status === "blocked") {
                await signOut(auth);
                alert("Your account has been blocked by the administrator.");
                window.location.reload();
                return;
            }
            await updateDoc(userDocRef, {
                lastLogin: serverTimestamp(),
                displayName: user.displayName || userData.displayName || "CinXphere User",
                email: user.email || userData.email || "anonymous"
            });
        }
    } catch (error) {
        console.error("Error syncing user profile:", error);
    }
}

export async function syncWatchlistToFirestore(watchlist) {
    const user = auth.currentUser;
    if (!user) return;
    const userDocRef = doc(db, "users", user.uid);
    try {
        await updateDoc(userDocRef, {
            watchlistSize: watchlist.length,
            watchlist: watchlist
        });
    } catch (error) {
        console.error("Error updating watchlist in Firestore:", error);
    }
}

export async function logPlaybackEventToFirestore(movieId, mediaType, title) {
    const user = auth.currentUser;
    try {
        await addDoc(collection(db, "playback_events"), {
            movieId: String(movieId),
            mediaType: mediaType,
            title: title,
            timestamp: serverTimestamp(),
            uid: user ? user.uid : "guest",
            userEmail: user ? user.email || "anonymous" : "guest"
        });
    } catch (error) {
        console.error("Error logging playback event to Firestore:", error);
    }
}

function showAuthError(msg) {
    const loginError = document.getElementById("loginError");
    const signupError = document.getElementById("signupError");
    if (loginError) loginError.innerText = msg;
    if (signupError) signupError.innerText = msg;
}

function clearErrors() {
    const loginError = document.getElementById("loginError");
    const signupError = document.getElementById("signupError");
    if (loginError) loginError.innerText = "";
    if (signupError) signupError.innerText = "";
}

function showLogin() {
    const tabLogin = document.getElementById("tabLogin");
    const tabSignup = document.getElementById("tabSignup");
    const panelLogin = document.getElementById("panelLogin");
    const panelSignup = document.getElementById("panelSignup");
    if (tabLogin) tabLogin.classList.add("active");
    if (tabSignup) tabSignup.classList.remove("active");
    if (panelLogin) panelLogin.style.display = "block";
    if (panelSignup) panelSignup.style.display = "none";
    clearErrors();
}

function showSignup() {
    const tabLogin = document.getElementById("tabLogin");
    const tabSignup = document.getElementById("tabSignup");
    const panelLogin = document.getElementById("panelLogin");
    const panelSignup = document.getElementById("panelSignup");
    if (tabSignup) tabSignup.classList.add("active");
    if (tabLogin) tabLogin.classList.remove("active");
    if (panelSignup) panelSignup.style.display = "block";
    if (panelLogin) panelLogin.style.display = "none";
    clearErrors();
}

export function closeAuthModal() {
    const authModal = document.getElementById("authModal");
    if (authModal) {
        authModal.classList.remove("active");
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
    }
}

export function openAuthModal(tab = "login") {
    const authModal = document.getElementById("authModal");
    if (authModal) {
        authModal.classList.add("active");
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        if (tab === "login") {
            showLogin();
        } else {
            showSignup();
        }
    }
}

export function isLoggedIn() {
    return !!auth.currentUser;
}

async function handleGoogleSignIn(triggerBtn) {
    const originalText = triggerBtn.innerHTML;
    triggerBtn.disabled = true;
    triggerBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Connecting...';

    try {
        const result = await signInWithPopup(auth, googleProvider);
        if (result && result.user) closeAuthModal();
    } catch (popupError) {
        if (
            popupError.code !== "auth/popup-closed-by-user" &&
            popupError.code !== "auth/cancelled-popup-request"
        ) {
            console.error("Google sign-in error:", popupError);
            showAuthError(popupError.message.replace("Firebase: ", ""));
        }
    } finally {
        triggerBtn.disabled = false;
        triggerBtn.innerHTML = originalText;
    }
}

export function initAuth(onWatchlistSynced) {
    try {
        const loginNavBtn = document.getElementById("loginNavBtn");
        const authModal = document.getElementById("authModal");
        const authCloseBtn = document.getElementById("authCloseBtn");
        const tabLogin = document.getElementById("tabLogin");
        const tabSignup = document.getElementById("tabSignup");
        const goToSignup = document.getElementById("goToSignup");
        const goToLogin = document.getElementById("goToLogin");
        const googleLoginBtn = document.getElementById("googleLoginBtn");
        const googleSignupBtn = document.getElementById("googleSignupBtn");
        const loginEmail = document.getElementById("loginEmail");
        const loginPassword = document.getElementById("loginPassword");
        const loginError = document.getElementById("loginError");
        const loginSubmitBtn = document.getElementById("loginSubmitBtn");
        const signupName = document.getElementById("signupName");
        const signupEmail = document.getElementById("signupEmail");
        const signupPassword = document.getElementById("signupPassword");
        const signupConfirmPassword = document.getElementById("signupConfirmPassword");
        const signupError = document.getElementById("signupError");
        const signupSubmitBtn = document.getElementById("signupSubmitBtn");
        const userAvatarMenu = document.getElementById("userAvatarMenu");
        const userAvatarCircle = document.getElementById("userAvatarCircle");
        const avatarDropdownIcon = document.getElementById("avatarDropdownIcon");
        const avatarDropdownName = document.getElementById("avatarDropdownName");
        const avatarDropdownEmail = document.getElementById("avatarDropdownEmail");
        const dropdownSignOut = document.getElementById("dropdownSignOut");
        const dropdownMyList = document.getElementById("dropdownMyList");

        if (loginNavBtn) loginNavBtn.addEventListener("click", () => openAuthModal("login"));
        if (authCloseBtn) authCloseBtn.addEventListener("click", closeAuthModal);
        if (authModal) {
            authModal.addEventListener("click", (e) => {
                if (e.target === authModal) closeAuthModal();
            });
        }
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && authModal && authModal.classList.contains("active")) {
                closeAuthModal();
            }
        });

        if (tabLogin) tabLogin.addEventListener("click", showLogin);
        if (goToLogin) goToLogin.addEventListener("click", (e) => { e.preventDefault(); showLogin(); });
        if (tabSignup) tabSignup.addEventListener("click", showSignup);
        if (goToSignup) goToSignup.addEventListener("click", (e) => { e.preventDefault(); showSignup(); });

        document.querySelectorAll(".toggle-pw").forEach((btn) => {
            btn.addEventListener("click", (e) => {
                e.preventDefault();
                const targetId = btn.getAttribute("data-target");
                const input = document.getElementById(targetId);
                const icon = btn.querySelector("i");
                if (!input) return;
                if (input.type === "password") {
                    input.type = "text";
                    icon && icon.classList.replace("fa-eye", "fa-eye-slash");
                } else {
                    input.type = "password";
                    icon && icon.classList.replace("fa-eye-slash", "fa-eye");
                }
            });
        });

        if (googleLoginBtn) googleLoginBtn.addEventListener("click", () => handleGoogleSignIn(googleLoginBtn));
        if (googleSignupBtn) googleSignupBtn.addEventListener("click", () => handleGoogleSignIn(googleSignupBtn));

        if (signupSubmitBtn) {
            signupSubmitBtn.addEventListener("click", async (e) => {
                e.preventDefault();
                if (signupError) signupError.innerText = "";
                const name = signupName ? signupName.value.trim() : "";
                const email = signupEmail ? signupEmail.value.trim() : "";
                const password = signupPassword ? signupPassword.value : "";
                const confirmPassword = signupConfirmPassword ? signupConfirmPassword.value : "";

                if (!name) {
                    if (signupError) signupError.innerText = "Please enter your name.";
                    return;
                }
                if (!email) {
                    if (signupError) signupError.innerText = "Please enter your email address.";
                    return;
                }
                if (password.length < 6) {
                    if (signupError) signupError.innerText = "Password must be at least 6 characters.";
                    return;
                }
                if (password !== confirmPassword) {
                    if (signupError) signupError.innerText = "Passwords do not match.";
                    return;
                }

                const originalText = signupSubmitBtn.innerHTML;
                signupSubmitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Loading...';
                signupSubmitBtn.disabled = true;

                try {
                    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                    await updateProfile(userCredential.user, { displayName: name });
                    closeAuthModal();
                    if (signupEmail) signupEmail.value = "";
                    if (signupPassword) signupPassword.value = "";
                    if (signupConfirmPassword) signupConfirmPassword.value = "";
                    if (signupName) signupName.value = "";
                } catch (error) {
                    if (signupError) signupError.innerText = error.message.replace("Firebase: ", "");
                } finally {
                    signupSubmitBtn.innerHTML = originalText;
                    signupSubmitBtn.disabled = false;
                }
            });
        }

        if (loginSubmitBtn) {
            loginSubmitBtn.addEventListener("click", async (e) => {
                e.preventDefault();
                if (loginError) loginError.innerText = "";
                const email = loginEmail ? loginEmail.value.trim() : "";
                const password = loginPassword ? loginPassword.value : "";

                if (!email || !password) {
                    if (loginError) loginError.innerText = "Please enter both email and password.";
                    return;
                }

                const originalText = loginSubmitBtn.innerHTML;
                loginSubmitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Loading...';
                loginSubmitBtn.disabled = true;

                try {
                    await signInWithEmailAndPassword(auth, email, password);
                    closeAuthModal();
                    if (loginEmail) loginEmail.value = "";
                    if (loginPassword) loginPassword.value = "";
                } catch (error) {
                    if (loginError) loginError.innerText = "Invalid email or password.";
                } finally {
                    loginSubmitBtn.innerHTML = originalText;
                    loginSubmitBtn.disabled = false;
                }
            });
        }

        [loginEmail, loginPassword].forEach((el) => {
            if (el && loginSubmitBtn) {
                el.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        loginSubmitBtn.click();
                    }
                });
            }
        });

        [signupName, signupEmail, signupPassword, signupConfirmPassword].forEach((el) => {
            if (el && signupSubmitBtn) {
                el.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        signupSubmitBtn.click();
                    }
                });
            }
        });

        if (dropdownSignOut) {
            dropdownSignOut.addEventListener("click", async () => {
                if (userAvatarMenu) userAvatarMenu.classList.remove("open");
                await signOut(auth);
                const navMyList = document.getElementById("navMyList");
                const navHome = document.getElementById("navHome");
                if (navMyList && navMyList.classList.contains("active") && navHome) {
                    navHome.click();
                }
            });
        }

        if (dropdownMyList) {
            dropdownMyList.addEventListener("click", () => {
                if (userAvatarMenu) userAvatarMenu.classList.remove("open");
                const navMyList = document.getElementById("navMyList");
                if (navMyList) navMyList.click();
            });
        }

        onAuthStateChanged(auth, async (user) => {
            if (user) {
                let docSnap;
                try {
                    const userDocRef = doc(db, "users", user.uid);
                    docSnap = await getDoc(userDocRef);
                } catch (dbErr) {
                    console.error("Error fetching user data from Firestore on login:", dbErr);
                }

                if (docSnap && docSnap.exists()) {
                    const userData = docSnap.data();
                    if (userData.status === "blocked") {
                        await signOut(auth);
                        alert("Your account has been blocked by the administrator.");
                        window.location.reload();
                        return;
                    }
                    if (userData.watchlist) {
                        localStorage.setItem("cinxphere_mylist", JSON.stringify(userData.watchlist));
                        if (onWatchlistSynced) onWatchlistSynced();
                    }
                }

                await syncUserProfile(user);
                localStorage.setItem(
                    "cinxphere_session",
                    JSON.stringify({
                        id: user.uid,
                        name: user.displayName || user.email || "CinXphere User",
                        email: user.email || ""
                    })
                );

                if (loginNavBtn) loginNavBtn.style.display = "none";
                if (userAvatarMenu) userAvatarMenu.style.display = "flex";
                const initialSource = user.displayName || user.email || "U";
                const initialChar = initialSource.charAt(0).toUpperCase();
                if (userAvatarCircle) userAvatarCircle.innerText = initialChar;
                if (avatarDropdownIcon) avatarDropdownIcon.innerText = initialChar;
                if (avatarDropdownEmail) avatarDropdownEmail.innerText = user.email || "";
                if (avatarDropdownName) avatarDropdownName.innerText = user.displayName || "User";
            } else {
                localStorage.removeItem("cinxphere_session");
                localStorage.removeItem("cinxphere_mylist");
                if (onWatchlistSynced) onWatchlistSynced();

                if (loginNavBtn) loginNavBtn.style.display = "flex";
                if (userAvatarMenu) {
                    userAvatarMenu.style.display = "none";
                    userAvatarMenu.classList.remove("open");
                }
            }
        });

        if (userAvatarCircle && userAvatarMenu) {
            userAvatarCircle.addEventListener("click", (e) => {
                e.stopPropagation();
                userAvatarMenu.classList.toggle("open");
            });
        }

        document.addEventListener("click", (e) => {
            if (userAvatarMenu && userAvatarMenu.classList.contains("open") && !userAvatarMenu.contains(e.target)) {
                userAvatarMenu.classList.remove("open");
            }
        });
    } catch (err) {
        console.error("CinXphere Auth setup error:", err);
    }
}

window.syncWatchlistToFirestore = syncWatchlistToFirestore;
window.logPlaybackEventToFirestore = logPlaybackEventToFirestore;
window.isLoggedIn = isLoggedIn;
window.openAuthModal = openAuthModal;
window.closeAuthModal = closeAuthModal;

