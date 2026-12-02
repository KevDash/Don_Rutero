/* -----------------------------------------------------
   MÓDULO DE AUTENTICACIÓN Y GESTIÓN DE SESIÓN (Ruta_Bus)
   ----------------------------------------------------- */

let toastHideTimer = null;

// Estado global de la sesión
const Auth = {
    user: null, // { username, role }

    init: async () => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const userData = await Api.verifyToken();
                Auth.user = userData;
                if (userData && userData.username) localStorage.setItem('username', userData.username);
                if (userData && userData.role) localStorage.setItem('role', userData.role);
                Auth.updateUI();
            } catch (err) {
                if (err && (err.status === 401 || err.status === 403)) {
                    console.warn("Token guardado no válido:", err.message);
                    Auth.logout();
                    return;
                }
                // Conservar sesión local si el backend está despertando (5xx) o no hay señal en el camión
                console.warn("No se pudo verificar sesión ahora (posible red/servidor despertando):", err ? err.message : err);
                const cachedUsername = localStorage.getItem('username');
                const cachedRole = localStorage.getItem('role');
                if (cachedUsername && cachedRole) {
                    Auth.user = {
                        username: cachedUsername,
                        role: cachedRole,
                        offlineCached: true
                    };
                }
                Auth.updateUI();
            }
        } else {
            Auth.updateUI();
        }
    },

    login: async (username, password) => {
        try {
            const data = await Api.login(username, password);
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.username);
            localStorage.setItem('role', data.role);
            Auth.user = {
                username: data.username,
                role: data.role,
                email: data.email || '',
                createdAtMs: data.createdAtMs || null
            };
            Auth.updateUI();
            showToast('Sesión iniciada correctamente');
            return true;
        } catch (err) {
            showToast(err.message, 'error');
            return false;
        }
    },

    loginWithGoogle: async (credential) => {
        try {
            const data = await Api.loginWithGoogle(credential);
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.username);
            localStorage.setItem('role', data.role);
            Auth.user = {
                username: data.username,
                role: data.role,
                email: data.email || '',
                createdAtMs: data.createdAtMs || null
            };
            Auth.updateUI();
            showToast(data.googleNewUser
                ? '¡Cuenta creada y sesión iniciada con Google!'
                : 'Sesión iniciada con Google');
            return true;
        } catch (err) {
            showToast(err.message || 'Error al iniciar sesión con Google', 'error');
            return false;
        }
    },

    register: async (email, username, password, verificationCode) => {
        try {
            await Api.register(email, username, password, verificationCode);
            showToast('¡Cuenta creada y verificada con éxito! Ya puedes iniciar sesión.');
            return true;
        } catch (err) {
            showToast(err.message, 'error');
            return false;
        }
    },

    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        localStorage.removeItem('role');
        Auth.user = null;
        Auth.updateUI();
        showToast('Sesión cerrada');
        
        // Si el usuario está en el panel de administrador, redireccionar a la página principal
        if (window.location.pathname.includes('admin.html')) {
            window.location.href = 'index.html';
        }
    },

    updateUI: () => {
        const userBadge = document.getElementById('user-badge');
        const adminBtn = document.getElementById('admin-btn');
        const loginBtn = document.getElementById('login-btn');
        const menuTitle = document.getElementById('menu-auth-title');
        const menuSub = document.getElementById('menu-auth-subtitle');
        
        if (Auth.user) {
            // Usuario Autenticado
            if (userBadge) {
                userBadge.innerHTML = '';
                const avatar = document.createElement('img');
                avatar.src = 'assets/icons/ui_usuario.svg';
                avatar.style.cssText = 'width:14px; height:14px; vertical-align:-2px;';
                const nameSpan = document.createElement('span');
                nameSpan.textContent = Auth.user.username;
                userBadge.appendChild(avatar);
                userBadge.appendChild(document.createTextNode(' '));
                userBadge.appendChild(nameSpan);
                userBadge.style.display = 'flex';
                userBadge.title = 'Ver mi perfil';
            }
            if (loginBtn) loginBtn.style.display = 'none';

            // Mostrar botón de Admin si tiene el rol
            if (Auth.user.role === 'ROLE_ADMIN') {
                if (adminBtn) adminBtn.style.display = 'flex';
            } else {
                if (adminBtn) adminBtn.style.display = 'none';
            }
            const tFn = window.DonRuteroI18n ? window.DonRuteroI18n.t : null;
            if (menuTitle) menuTitle.textContent = tFn ? tFn('menu_auth_hi', { name: Auth.user.username }) : `Hola, ${Auth.user.username}`;
            if (menuSub) menuSub.textContent = tFn ? tFn('menu_auth_signout') : 'Haz clic para cerrar sesión';
        } else {
            // Usuario Anónimo
            if (userBadge) {
                userBadge.style.display = 'none';
            }
            if (loginBtn) {
                loginBtn.style.display = 'flex';
            }
            if (adminBtn) {
                adminBtn.style.display = 'none';
            }
            const tFn = window.DonRuteroI18n ? window.DonRuteroI18n.t : null;
            if (menuTitle) menuTitle.textContent = tFn ? tFn('menu_auth_signin') : 'Iniciar sesión';
            if (menuSub) menuSub.textContent = tFn ? tFn('menu_auth_sub') : 'Guarda tus favoritos y comenta';
        }
    }
};

// Función global para mostrar notificaciones flotantes (Toast)
function showToast(message, type = 'success') {
    let toast = document.getElementById('toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast';
        toast.className = 'toast';
        document.body.appendChild(toast);
    }
    if (toastHideTimer) {
        clearTimeout(toastHideTimer);
        toastHideTimer = null;
    }
    toast.textContent = message;
    toast.className = 'toast show';
    if (type === 'error') {
        toast.classList.add('error');
    }
    toastHideTimer = setTimeout(() => {
        toast.classList.remove('show');
        toastHideTimer = null;
    }, 3500);
}
