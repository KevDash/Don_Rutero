/* =========================================================
   DON RUTERO — Internacionalización ligera (ES / EN)
   Enfocada a locales de Mazatlán y turismo internacional.
   ========================================================= */

(function () {
    const LANG_STORAGE_KEY = 'donRuteroLang';
    let currentLang = 'es';

    try {
        const urlParams = new URLSearchParams(window.location.search || '');
        const qp = (urlParams.get('lang') || '').toLowerCase();
        const stored = (localStorage.getItem(LANG_STORAGE_KEY) || '').toLowerCase();
        if (qp === 'en' || qp === 'es') {
            currentLang = qp;
            localStorage.setItem(LANG_STORAGE_KEY, currentLang);
        } else if (stored === 'en' || stored === 'es') {
            currentLang = stored;
        }
    } catch (_) {}

    const STRINGS = {
        es: {
            doc_title: 'Don Rutero — Rutas de Camiones de Mazatlán',
            splash_sub: 'Cargando rutas y paradas de Mazatlán…',
            nav_donate: 'Apoyar',
            nav_login: 'Iniciar Sesión',
            nav_notifications_title: 'Avisos',
            nav_menu_title: 'Abrir menú',
            tab_rutas: 'Ver Rutas',
            tab_planificador: '¿Cómo Llego?',
            search_placeholder: 'Buscar ruta, colonia o lugar...',
            routes_title: 'Rutas',
            compare_btn: 'Comparar',
            compare_exit: 'Listo',
            compare_clear: 'Limpiar',
            compare_title_empty: 'Selecciona hasta 3 rutas para comparar cruces ({n}/3)',
            compare_title_active: 'Comparando {n} rutas en el mapa',
            compare_chip_add: '+ Comparar',
            compare_chip_added: '✓ Comparando',
            fare_normal: 'Normal',
            fare_student: 'Estudiante',
            fare_student_short: 'Est.',
            pill_all: 'Todas',
            pill_fav: 'Favoritas',
            pill_tourist: 'Turístico',
            pill_guides: 'Guías',
            pill_downtown: 'Centro',
            pill_frequent: 'Frecuentes',
            planner_title: 'Planea tu viaje',
            planner_subtitle: 'Indica tu colonia, lugar o código postal de origen y destino para ver qué camión te lleva.',
            origin_label: 'Origen',
            origin_placeholder: 'Col. Juárez, 82180, UAS...',
            dest_label: 'Destino',
            dest_placeholder: 'Gran Acuario, Cerritos, 82110...',
            pick_on_map: 'Elegir en mapa',
            swap_btn: 'Invertir',
            tourist_spots_title: 'Lugares clave de Mazatlán',
            tourist_spots_hint: 'Toca para fijar destino',
            max_walk_label: 'Caminata máx.',
            find_trip_btn: 'Buscar rutas',
            clear_btn: 'Limpiar',
            sort_recommended: 'Recomendado',
            sort_walk: 'Menos caminata',
            sort_fastest: 'Más rápido',
            detail_sighting_btn: '¡Vi pasar uno!',
            detail_share_btn: 'Compartir',
            detail_stops_title: 'Recorrido',
            detail_verified_badge: 'Trazado verificado · 2026',
            detail_verified_title: 'Recorrido georreferenciado calle por calle en Don Rutero',
            detail_hours: '~5:30 AM – 10:30 PM',
            detail_stops_count: '{n} paradas',
            detail_every_min: '~{m} min aprox.',
            detail_no_stops: 'Sin paradas registradas.',
            detail_stop_order: 'Parada #{n}',
            detail_schedule_note: 'Horarios y frecuencias aproximadas; en domingos y días festivos pueden espaciarse o terminar antes.',
            card_every_min: ' · ~{m} min aprox.',
            card_empty_favs: 'Aún no tienes rutas favoritas. Toca la estrella en cualquier camión para guardarlo aquí.',
            card_empty: 'No se encontraron rutas.',
            card_distance: 'A {d}',
            card_passed_ago: '● Pasó hace {m} min',
            fab_traffic: 'Tráfico',
            fab_location_title: 'Mi ubicación',
            traffic_flow_title: 'Flujo en Mazatlán',
            traffic_tap_hint: 'Toca un ícono vial para ver qué pasa',
            traffic_fluid: 'Fluido',
            traffic_moderate: 'Moderado',
            traffic_slow: 'Lento',
            sheet_expand: 'Expandir',
            sheet_routes: 'Ver rutas',
            sheet_map: 'Ver mapa',
            menu_suggest: 'Reportar o Sugerir ruta',
            menu_howto: 'Cómo usar la app',
            menu_faq: 'Preguntas frecuentes',
            menu_guide: 'Guía del transporte',
            menu_about: 'Acerca de Don Rutero',
            menu_terms: 'Términos de uso',
            menu_privacy: 'Aviso de privacidad',
            menu_install: 'Instalar app en dispositivo',
            menu_donate: 'Apoyar proyecto (Donaciones)',
            menu_auth_signin: 'Iniciar sesión',
            menu_auth_sub: 'Guarda tus favoritos y comenta',
            menu_auth_hi: 'Hola, {name}',
            menu_auth_signout: 'Haz clic para cerrar sesión',
            menu_subtitle: 'Transporte urbano · Mazatlán',
            legal_terms: 'Términos de uso',
            legal_privacy: 'Aviso de privacidad',
            notices_title: 'Avisos',
            notices_sub: 'Estado del servicio y rutas en Mazatlán',
            notices_report_title: 'Reportar bloqueo o incidente vial',
            notices_report_now: '+ Reportar ahora',
            trip_calculating: 'Calculando mejores rutas y transbordos...',
            trip_options_found: 'Opciones encontradas ({n}):',
            trip_best_recommended: 'Mejor opción',
            trip_best_walk: 'Menor caminata',
            trip_best_fastest: 'Más rápida',
            trip_direct: 'Directa',
            trip_transfer: '1 transbordo',
            trip_walk_unit: '{d} caminando',
            trip_bus_km: '{km} km en camión',
            trip_board: 'Sube:',
            trip_alight: 'Baja:',
            trip_near_stop: 'Cerca de {name}',
            trip_nearest_point: 'Punto más cercano del trazo',
            trip_from_origin: 'A {d} desde origen',
            trip_from_dest: 'A {d} del destino',
            trip_step1_take: '1. Toma {name}',
            trip_step2_transfer: '2. Transborda a {name}',
            trip_step3_alight: '3. Baja en:',
            trip_transfer_same: 'en el mismo cruce',
            trip_transfer_walk: 'caminando {m} m',
            trip_transfer_cross: 'Cruce de ambas rutas',
            trip_onboard_btn: 'Voy a bordo',
            trip_share_btn: 'Compartir',
            trip_no_routes_title: 'Sin ruta directa ni conexión en {d}',
            trip_no_routes_desc: 'Uno o ambos puntos quedan a más de {d} de los recorridos registrados.',
            trip_widen_btn: 'Ampliar caminata máx. a 1 km',
            trip_near_origin: 'Cerca del origen: {name} ({d}).',
            trip_near_dest: 'Cerca del destino: {name} ({d}).',
            trip_walkable_hint: 'Tu destino está a {m} m (~{min} min caminando). Puedes llegar a pie sin tomar camión.',
            trip_show_buses_anyway: 'Ver camiones cercanos de todos modos',
            dir_cross: 'Cruza al otro lado de la calle',
            dir_same: 'De tu lado de la acera',
            dir_default: 'Verifica el sentido al subir',
            dir_heading: 'Sentido hacia el {compass}',
            dir_heading_to: 'Sentido hacia el {compass} (rumbo a {stop})',
            alight_cross: 'Al bajar cruza al otro lado',
            alight_same: 'Te deja del mismo lado (sin cruzar)',
            alight_closer_loop_hint: 'También pasa más cerca a {d} siguiendo la vuelta (+{min} min en camión)',
            alight_switch_less_walk: 'Ver en Menos caminata',
            alight_closer_active: 'Bajada más cercana (siguiendo la vuelta)',
            night_closed_title: 'Horario habitual finalizado (5:30 AM – 10:30 PM)',
            night_closed_text: 'A esta hora es muy probable que la mayoría de los camiones ya no esté circulando en Mazatlán.',
            night_closing_title: 'Últimas vueltas del día',
            night_closing_text: 'El servicio urbano suele concluir entre 9:30 PM y 10:30 PM; confirma antes de esperar mucho tiempo.',
            catalog_count_title: '{r} rutas y {s} paradas en Mazatlán',
            info_understood: 'Entendido',
            donate_title: 'Apoya a Don Rutero',
            donate_btn: 'Donar en línea (Mercado Pago / PayPal / Ko-fi)',
            shortcut_casa: 'Casa',
            shortcut_chamba: 'Chamba',
            shortcut_escuela: 'Escuela',
            shortcut_goto: 'Ir a {name}',
            shortcut_save_hint: 'Elige un destino abajo y tócalo para guardarlo como {label}',
            traffic_src_tomtom_gps: 'TomTom + GPS en vivo Don Rutero',
            traffic_src_tomtom: 'TomTom Traffic en vivo',
            traffic_src_gps: 'GPS en vivo Don Rutero + horario',
            traffic_src_est: 'Estimación por horario de Mazatlán',
            traffic_live_fallback: 'Tráfico actual',
            traffic_pill_slow: 'Tráfico lento',
            traffic_pill_mod: 'Moderado',
            traffic_pill_fluid: 'Fluido',
            inc_opt_bloqueo: 'Bloqueo / Calle cerrada',
            inc_opt_accidente: 'Accidente / Choque',
            inc_opt_obras: 'Obras / Bacheo',
            inc_opt_inundacion: 'Calle inundada',
            inc_opt_desvio: 'Desvío de ruta',
            inc_opt_trafico: 'Tráfico muy lento',
            inc_opt_marcha: 'Marcha / Evento',
            inc_opt_sin_serv: 'Ya no están pasando',
            inc_opt_averiada: 'Camión descompuesto',
            inc_opt_otro: 'Otro incidente...',
            inc_zone_custom: 'Otra avenida, calle o colonia...',
            inc_ph_custom_type: '¿Qué está pasando? (ej. fuga de agua, semáforo apagado)',
            inc_ph_custom_zone: 'Escribe avenida, calle o colonia (ej. Av. Reforma, Col. Juárez)',
            inc_ph_desc: 'Detalle breve para coincidir (ej. choque frente al Acuario)',
            inc_submit_btn: 'Enviar reporte en vivo (3 similares = Alerta)',
            notice_student_title: 'Tarifa estudiantil: $3.50 MXN',
            notice_student_body: 'Activa el modo Estudiante en Rutas o en "¿Cómo Llego?" para calcular tu viaje o transbordo usando credencial vigente / TIIE.',
            notice_student_time: 'Tarifa general: $13.00 – $16.00 MXN',
            notice_catalog_body: 'Consulta recorridos calle por calle con flechas de dirección, guarda tus rutas favoritas y comparte cualquier ruta o parada mediante código QR.',
            notice_catalog_time: 'Horario habitual: 5:30 AM – 10:30 PM',
            notice_transfer_title: 'Sentido de subida y transbordos',
            notice_transfer_body: 'El planificador te indica en qué dirección pasa el camión, si te conviene cruzar la calle y dónde transbordar cuando no hay ruta directa.',
            notice_transfer_time: 'Disponible en "¿Cómo Llego?"',
            notices_report_route_btn: '¿Notaste un desvío o cambio? Reportar ruta',
            acc_title_default: 'Mi perfil',
            acc_subtitle: 'Gestiona tu cuenta de Don Rutero',
            acc_email: 'Correo',
            acc_registered: 'Registrado',
            acc_btn_edit_name: 'Cambiar nombre de usuario',
            acc_ph_new_name: 'Nuevo nombre de usuario (3-30 caracteres)',
            acc_hint_name: 'Usa letras, números, punto (.), guion (-) o guion bajo (_).',
            acc_btn_save_name: 'Guardar nombre',
            acc_btn_change_pwd: 'Cambiar contraseña',
            acc_ph_cur_pwd: 'Contraseña actual',
            acc_ph_new_pwd: 'Nueva contraseña (8+, mayús, minús, núm, símbolo)',
            acc_ph_conf_pwd: 'Confirmar nueva contraseña',
            acc_btn_save_pwd: 'Guardar nueva contraseña',
            acc_logout_btn: 'Cerrar sesión',
            acc_delete_btn: 'Eliminar mi cuenta',
            acc_delete_warn: 'Esta acción borrará permanentemente tu cuenta de Don Rutero.',
            acc_delete_yes: 'Sí, eliminar',
            acc_delete_no: 'Cancelar',
            login_title: 'Iniciar Sesión',
            login_sub_default: 'Bienvenido de nuevo a Don Rutero',
            login_sub_google: 'Accede rápido y seguro con tu cuenta de Google',
            login_divider: 'o con tu usuario',
            login_user_lbl: 'Usuario o Correo',
            login_user_ph: 'Tu usuario o correo',
            login_pwd_lbl: 'Contraseña',
            login_forgot_link: '¿Olvidaste tu contraseña?',
            login_submit_btn: 'Entrar a mi cuenta',
            login_no_account: '¿No tienes cuenta?',
            login_register_link: 'Regístrate aquí',
            report_title: 'Reportar o Sugerir Ruta',
            report_sub: 'Ayúdanos a mejorar el transporte en Mazatlán',
            report_type_lbl: 'Tipo de aporte',
            report_opt_desvio: 'Reporte de Desvío u Obras en ruta',
            report_opt_parada: 'Sugerir nueva Parada Oficial',
            report_opt_falta: 'Falta una Ruta (Ej. Águilas del Pacífico)',
            report_opt_corr: 'Corregir Trayecto o Horario',
            report_opt_gen: 'Comentario o Sugerencia General',
            report_route_lbl: 'Ruta / Colonia o Concesionario',
            report_route_ph: 'Ej. Alianza Cerritos, Águilas Chula Vista, Juárez...',
            report_desc_lbl: 'Descripción y Detalles',
            report_desc_ph: 'Describe el cambio, por dónde está pasando el camión o tu sugerencia...',
            report_submit_btn: 'Enviar reporte',
            reg_title: 'Crear cuenta',
            reg_sub: 'Únete a la comunidad de transporte en Mazatlán',
            reg_divider: 'o regístrate con correo',
            reg_google_note: 'Crea tu cuenta en un clic con Google (tu correo queda verificado al instante sin esperar códigos).',
            reg_email_lbl: 'Correo electrónico',
            reg_email_ph: 'ejemplo@correo.com',
            reg_conf_email_lbl: 'Confirmar correo electrónico',
            reg_conf_email_ph: 'Repite tu correo (ej. @gmail.com / @upsin.edu.mx)',
            reg_user_lbl: 'Nombre de usuario',
            reg_user_ph: 'Ej. juan_perez',
            reg_user_note: 'Sin espacios ni acentos (3–30 caracteres: letras, números, . _ -)',
            reg_pwd_lbl: 'Contraseña',
            reg_pwd_ph: '8+ caracteres, mayús, minús, núm y símbolo',
            reg_conf_pwd_lbl: 'Confirmar contraseña',
            reg_conf_pwd_ph: 'Repite tu contraseña',
            reg_submit_btn: 'Siguiente: Verificar correo',
            reg_legal_prefix: 'Al crear tu cuenta aceptas los ',
            reg_legal_mid: ' y el ',
            reg_has_account: '¿Ya tienes cuenta?',
            reg_open_login: 'Inicia sesión',
            reg_step2_title: 'Verificar correo',
            reg_step2_sub: 'Hemos enviado un código de 6 dígitos a:',
            reg_step2_lbl: 'Ingresa tu código de verificación:',
            reg_step2_btn: 'Verificar y crear cuenta',
            reg_step2_resend_q: '¿No te llegó?',
            reg_step2_resend_link: 'Reenviar código',
            reg_step2_back: 'Volver a corregir datos',
            forgot_title: 'Recuperar contraseña',
            forgot_sub: 'Te enviaremos un código de seguridad para restablecer tu acceso.',
            forgot_email_lbl: 'Correo electrónico registrado',
            forgot_send_btn: 'Enviar código de recuperación',
            forgot_sent_to: 'Código enviado a:',
            forgot_code_lbl: 'Código de 6 dígitos:',
            forgot_new_pwd_lbl: 'Nueva contraseña',
            forgot_conf_pwd_lbl: 'Confirmar nueva contraseña',
            forgot_conf_pwd_ph: 'Repite tu nueva contraseña',
            forgot_reset_btn: 'Restablecer contraseña',
            forgot_other_email: 'Usar otro correo',
            forgot_back_login: 'Volver a iniciar sesión',
            qr_title: 'QR de Paradero',
            qr_sub: 'Escanea o descarga la tarjeta lista para tótem físico',
            qr_kind_route: 'RUTA DE CAMIÓN',
            qr_kind_stop: 'PARADERO MAZATLÁN',
            qr_localhost_note: 'En desarrollo local (`localhost`), el enlace apunta a tu equipo; al abrirlo desde tu red local o dominio público, el QR dirigirá directo a esa URL.',
            qr_download_btn: 'Descargar tarjeta PNG',
            qr_copy_btn: 'Copiar enlace',
            donate_sub: 'Proyecto ciudadano gratuito en Mazatlán. Cualquier aporte (cualquier monto ya es suficiente para apoyar) ayuda a cubrir servidores, mapas y nuevas rutas.',
            donate_spei_title: 'Transferencia SPEI / Depósito',
            donate_bank_default: 'Configura tu banco',
            donate_holder: 'Titular',
            donate_clabe: 'CLABE Interbancaria',
            donate_card: 'Tarjeta débito (OXXO)',
            donate_copy: 'Copiar',
            sighting_empty: '¿Acabas de ver este camión? Avísale a otros pasajeros',
            sighting_seen_ago: 'Visto hace {t}',
            sighting_locate: 'Ver punto',
            guides_intro_title: 'Modo Turista en Camión',
            guides_intro_sub: 'Guías rápidas para moverte por Mazatlán pagando $13–$16 MXN sin pagar de más en traslados cortos.',
            guides_launch_btn: 'Ver qué camión tomar en el mapa',
            routes_nearby_btn: 'Cerca de mí',
            routes_nearby_title: 'Centrar en tu ubicación y ver rutas cercanas (500 m)',
            stop_routes_label: 'Rutas que pasan aquí:',
            stop_routes_none: 'Parada verificada de la red',
            stop_from_here_btn: 'Salir de aquí',
            stop_to_here_btn: 'Ir hacia aquí',
            legend_compare_title: 'Comparando rutas',
            legend_transfer_title: 'Viaje con transbordo',
            pwd_len: '8+ caracteres',
            pwd_upper: '1 mayúscula',
            pwd_lower: '1 minúscula',
            pwd_digit: '1 número',
            pwd_symbol: '1 símbolo (!@#)',
            reg_user_invalid: '⚠️ Sin espacios ni acentos: usa solo letras, números, . _ o -',
            reg_submit_direct: 'Crear cuenta',
            pulse_empty_notices: 'Sin bloqueos ni avisos urgentes activos en este momento.',
            close_word: 'Cerrar',
            footer_rights: '© 2026 Don Rutero · Todos los derechos reservados',
            stop_qr_btn: 'Ver QR de paradero',
            nav_donate_title: 'Apoyar proyecto (Donaciones)',
            compare_btn_title: 'Ver 2 o 3 rutas a la vez en el mapa para comparar cruces',
            fab_traffic_title: 'Mostrar u ocultar tráfico en Mazatlán'
        },
        en: {
            doc_title: 'Don Rutero — Mazatlán Bus Routes',
            splash_sub: 'Loading Mazatlán bus routes & stops…',
            nav_donate: 'Support',
            nav_login: 'Sign in',
            nav_notifications_title: 'Alerts',
            nav_menu_title: 'Open menu',
            tab_rutas: 'Routes',
            tab_planificador: 'How to Go',
            search_placeholder: 'Search route, area or place...',
            routes_title: 'Routes',
            compare_btn: 'Compare',
            compare_exit: 'Done',
            compare_clear: 'Clear',
            compare_title_empty: 'Select up to 3 routes to compare crossings ({n}/3)',
            compare_title_active: 'Comparing {n} routes on map',
            compare_chip_add: '+ Compare',
            compare_chip_added: '✓ Comparing',
            fare_normal: 'Regular',
            fare_student: 'Student',
            fare_student_short: 'Stu.',
            pill_all: 'All',
            pill_fav: 'Favorites',
            pill_tourist: 'Tourist',
            pill_guides: 'Guides',
            pill_downtown: 'Downtown',
            pill_frequent: 'Frequent',
            planner_title: 'Plan your trip',
            planner_subtitle: 'Enter your origin and destination neighborhood, landmark or ZIP to find the right bus.',
            origin_label: 'Origin',
            origin_placeholder: 'Hotel, Marina, Pino Suárez Market...',
            dest_label: 'Destination',
            dest_placeholder: 'Gran Acuario, Cerritos, Golden Zone...',
            pick_on_map: 'Pick on map',
            swap_btn: 'Swap',
            tourist_spots_title: 'Top Mazatlán Spots',
            tourist_spots_hint: 'Tap to set destination',
            max_walk_label: 'Max walk',
            find_trip_btn: 'Find buses',
            clear_btn: 'Clear',
            sort_recommended: 'Best',
            sort_walk: 'Less walk',
            sort_fastest: 'Fastest',
            detail_sighting_btn: 'Just saw one!',
            detail_share_btn: 'Share',
            detail_stops_title: 'Route stops',
            detail_verified_badge: 'Verified path · 2026',
            detail_verified_title: 'Street-by-street verified bus path in Don Rutero',
            detail_hours: '~5:30 AM – 10:30 PM',
            detail_stops_count: '{n} stops',
            detail_every_min: '~{m} min avg',
            detail_no_stops: 'No registered stops.',
            detail_stop_order: 'Stop #{n}',
            detail_schedule_note: 'Schedules and headways are approximate; Sundays and holidays may run less frequently or end earlier.',
            card_every_min: ' · ~{m} min avg',
            card_empty_favs: 'No favorite routes yet. Tap the star icon on any bus route to save it here.',
            card_empty: 'No matching routes found.',
            card_distance: '{d} away',
            card_passed_ago: '● Seen {m} min ago',
            fab_traffic: 'Traffic',
            fab_location_title: 'My location',
            traffic_flow_title: 'Mazatlán Traffic',
            traffic_tap_hint: 'Tap a road icon for details',
            traffic_fluid: 'Smooth',
            traffic_moderate: 'Moderate',
            traffic_slow: 'Slow',
            sheet_expand: 'Expand',
            sheet_routes: 'Routes',
            sheet_map: 'Map',
            menu_suggest: 'Report or Suggest route',
            menu_howto: 'How to use app',
            menu_faq: 'FAQ',
            menu_guide: 'Mazatlán Transit Guide',
            menu_about: 'About Don Rutero',
            menu_terms: 'Terms of use',
            menu_privacy: 'Privacy policy',
            menu_install: 'Install app on device',
            menu_donate: 'Support project (Donate)',
            menu_auth_signin: 'Sign in',
            menu_auth_sub: 'Save favorites & report sightings',
            menu_auth_hi: 'Hi, {name}',
            menu_auth_signout: 'Click to manage or sign out',
            menu_subtitle: 'Urban Transit · Mazatlán',
            legal_terms: 'Terms of use',
            legal_privacy: 'Privacy policy',
            notices_title: 'Alerts',
            notices_sub: 'Service status & community alerts in Mazatlán',
            notices_report_title: 'Report roadblock or traffic incident',
            notices_report_now: '+ Report now',
            trip_calculating: 'Calculating best bus routes & transfers...',
            trip_options_found: 'Options found ({n}):',
            trip_best_recommended: 'Best option',
            trip_best_walk: 'Shortest walk',
            trip_best_fastest: 'Fastest',
            trip_direct: 'Direct',
            trip_transfer: '1 transfer',
            trip_walk_unit: '{d} walk',
            trip_bus_km: '{km} km by bus',
            trip_board: 'Board:',
            trip_alight: 'Get off:',
            trip_near_stop: 'Near {name}',
            trip_nearest_point: 'Closest point on bus line',
            trip_from_origin: '{d} from origin',
            trip_from_dest: '{d} from destination',
            trip_step1_take: '1. Take {name}',
            trip_step2_transfer: '2. Transfer to {name}',
            trip_step3_alight: '3. Get off at:',
            trip_transfer_same: 'same intersection',
            trip_transfer_walk: 'walk {m} m',
            trip_transfer_cross: 'Routes crossing point',
            trip_onboard_btn: 'Track onboard',
            trip_share_btn: 'Share',
            trip_no_routes_title: 'No direct or 1-transfer bus within {d}',
            trip_no_routes_desc: 'One or both points are farther than {d} from registered bus lines.',
            trip_widen_btn: 'Expand max walk to 1 km',
            trip_near_origin: 'Near origin: {name} ({d}).',
            trip_near_dest: 'Near destination: {name} ({d}).',
            trip_walkable_hint: 'Your destination is only {m} m (~{min} min walk) away. You can walk there easily.',
            trip_show_buses_anyway: 'Show nearby buses anyway',
            dir_cross: 'Cross to the opposite side of the street',
            dir_same: 'Board from your side of the street',
            dir_default: 'Check direction before boarding',
            dir_heading: 'Heading {compass}',
            dir_heading_to: 'Heading {compass} (towards {stop})',
            alight_cross: 'Cross street after getting off',
            alight_same: 'Drops you on the same side (no crossing)',
            alight_closer_loop_hint: 'Also passes closer at {d} along the loop (+{min} min on bus)',
            alight_switch_less_walk: 'View in Shortest walk',
            alight_closer_active: 'Closest drop-off (further along loop)',
            night_closed_title: 'Regular bus service ended (5:30 AM – 10:30 PM)',
            night_closed_text: 'Most city buses in Mazatlán stop running at this hour. Consider taking a pulmonía or taxi.',
            night_closing_title: 'Last buses of the day',
            night_closing_text: 'Most Mazatlán routes finish between 9:30 PM and 10:30 PM. Plan ahead before waiting long.',
            catalog_count_title: '{r} routes & {s} stops in Mazatlán',
            info_understood: 'Got it',
            donate_title: 'Support Don Rutero',
            donate_btn: 'Donate online (Mercado Pago / PayPal / Ko-fi)',
            shortcut_casa: 'Home',
            shortcut_chamba: 'Work',
            shortcut_escuela: 'School',
            shortcut_goto: 'Go to {name}',
            shortcut_save_hint: 'Pick a destination below and tap to save as {label}',
            traffic_src_tomtom_gps: 'TomTom + Live Don Rutero GPS',
            traffic_src_tomtom: 'TomTom Live Traffic',
            traffic_src_gps: 'Live Don Rutero GPS + schedule',
            traffic_src_est: 'Estimated by Mazatlán rush hours',
            traffic_live_fallback: 'Current traffic',
            traffic_pill_slow: 'Heavy traffic',
            traffic_pill_mod: 'Moderate',
            traffic_pill_fluid: 'Smooth',
            inc_opt_bloqueo: 'Roadblock / Street closed',
            inc_opt_accidente: 'Accident / Crash',
            inc_opt_obras: 'Roadwork / Paving',
            inc_opt_inundacion: 'Flooded street',
            inc_opt_desvio: 'Bus detour',
            inc_opt_trafico: 'Very slow traffic',
            inc_opt_marcha: 'Parade / Public event',
            inc_opt_sin_serv: 'Buses stopped running',
            inc_opt_averiada: 'Broken-down bus',
            inc_opt_otro: 'Other incident...',
            inc_zone_custom: 'Other avenue, street or area...',
            inc_ph_custom_type: 'What is happening? (e.g. water leak, traffic light out)',
            inc_ph_custom_zone: 'Type avenue, street or neighborhood (e.g. Av. Reforma)',
            inc_ph_desc: 'Short detail so others match it (e.g. crash near Aquarium)',
            inc_submit_btn: 'Send live report (3 similar = Alert)',
            notice_student_title: 'Student fare: $3.50 MXN',
            notice_student_body: 'Switch to Student mode in Routes or How to Go to view student fares (valid Mexican student ID / TIIE required).',
            notice_student_time: 'Regular fare: $13.00 – $16.00 MXN',
            notice_catalog_body: 'Browse street-by-street bus routes with direction arrows, save favorites, and share any route or stop via QR code.',
            notice_catalog_time: 'Regular hours: 5:30 AM – 10:30 PM',
            notice_transfer_title: 'Boarding direction & transfers',
            notice_transfer_body: 'The trip planner tells you which direction the bus runs, whether to cross the street, and where to transfer if no direct bus exists.',
            notice_transfer_time: 'Available in "How to Go"',
            notices_report_route_btn: 'Spotted a detour or change? Report route',
            acc_title_default: 'My profile',
            acc_subtitle: 'Manage your Don Rutero account',
            acc_email: 'Email',
            acc_registered: 'Joined',
            acc_btn_edit_name: 'Change username',
            acc_ph_new_name: 'New username (3–30 chars)',
            acc_hint_name: 'Use letters, numbers, dot (.), hyphen (-) or underscore (_).',
            acc_btn_save_name: 'Save username',
            acc_btn_change_pwd: 'Change password',
            acc_ph_cur_pwd: 'Current password',
            acc_ph_new_pwd: 'New password (8+, upper, lower, digit, symbol)',
            acc_ph_conf_pwd: 'Confirm new password',
            acc_btn_save_pwd: 'Save new password',
            acc_logout_btn: 'Sign out',
            acc_delete_btn: 'Delete my account',
            acc_delete_warn: 'This will permanently delete your Don Rutero account.',
            acc_delete_yes: 'Yes, delete',
            acc_delete_no: 'Cancel',
            login_title: 'Sign in',
            login_sub_default: 'Welcome back to Don Rutero',
            login_sub_google: 'Sign in quickly and safely with Google',
            login_divider: 'or with your username',
            login_user_lbl: 'Username or Email',
            login_user_ph: 'Your username or email',
            login_pwd_lbl: 'Password',
            login_forgot_link: 'Forgot your password?',
            login_submit_btn: 'Sign in',
            login_no_account: "Don't have an account?",
            login_register_link: 'Sign up here',
            report_title: 'Report or Suggest a Route',
            report_sub: 'Help us improve public transit in Mazatlán',
            report_type_lbl: 'Report type',
            report_opt_desvio: 'Route Detour or Roadwork',
            report_opt_parada: 'Suggest Official Bus Stop',
            report_opt_falta: 'Missing Bus Route (e.g. Águilas del Pacífico)',
            report_opt_corr: 'Fix Path or Schedule',
            report_opt_gen: 'General Feedback or Suggestion',
            report_route_lbl: 'Route / Neighborhood or Operator',
            report_route_ph: 'e.g. Alianza Cerritos, Águilas Chula Vista, Juárez...',
            report_desc_lbl: 'Description & Details',
            report_desc_ph: 'Describe the change, street detour, or suggestion...',
            report_submit_btn: 'Submit report',
            reg_title: 'Create account',
            reg_sub: 'Join the Mazatlán transit community',
            reg_divider: 'or sign up with email',
            reg_google_note: 'Create your account in one tap with Google (instant verification, no codes needed).',
            reg_email_lbl: 'Email address',
            reg_email_ph: 'you@example.com',
            reg_conf_email_lbl: 'Confirm email address',
            reg_conf_email_ph: 'Re-enter your email address',
            reg_user_lbl: 'Username',
            reg_user_ph: 'e.g. john_doe',
            reg_user_note: 'No spaces or accents (3–30 chars: letters, numbers, . _ -)',
            reg_pwd_lbl: 'Password',
            reg_pwd_ph: '8+ chars, upper, lower, digit & symbol',
            reg_conf_pwd_lbl: 'Confirm password',
            reg_conf_pwd_ph: 'Repeat your password',
            reg_submit_btn: 'Next: Verify email',
            reg_legal_prefix: 'By creating an account you agree to the ',
            reg_legal_mid: ' and ',
            reg_has_account: 'Already have an account?',
            reg_open_login: 'Sign in',
            reg_step2_title: 'Verify email',
            reg_step2_sub: 'We sent a 6-digit verification code to:',
            reg_step2_lbl: 'Enter your verification code:',
            reg_step2_btn: 'Verify & create account',
            reg_step2_resend_q: "Didn't receive it?",
            reg_step2_resend_link: 'Resend code',
            reg_step2_back: 'Go back to edit details',
            forgot_title: 'Reset password',
            forgot_sub: "We'll send a security code to reset access to your account.",
            forgot_email_lbl: 'Registered email',
            forgot_send_btn: 'Send recovery code',
            forgot_sent_to: 'Code sent to:',
            forgot_code_lbl: '6-digit code:',
            forgot_new_pwd_lbl: 'New password',
            forgot_conf_pwd_lbl: 'Confirm new password',
            forgot_conf_pwd_ph: 'Repeat your new password',
            forgot_reset_btn: 'Reset password',
            forgot_other_email: 'Use a different email',
            forgot_back_login: 'Back to sign in',
            qr_title: 'Bus Stop QR Card',
            qr_sub: 'Scan or download a print-ready totem card',
            qr_kind_route: 'BUS ROUTE',
            qr_kind_stop: 'MAZATLÁN BUS STOP',
            qr_localhost_note: 'In local development (`localhost`), the link points to your computer; on your public domain, the QR resolves directly there.',
            qr_download_btn: 'Download PNG card',
            qr_copy_btn: 'Copy link',
            donate_sub: 'Free civic transit project in Mazatlán. Any voluntary support (any amount helps) covers servers, maps, and new bus routes.',
            donate_spei_title: 'Bank Transfer (SPEI Mexico) / Deposit',
            donate_bank_default: 'Configure bank',
            donate_holder: 'Account Holder',
            donate_clabe: 'CLABE (Mexico Interbank)',
            donate_card: 'Debit card (OXXO)',
            donate_copy: 'Copy',
            sighting_empty: 'Just saw this bus pass? Let other riders know',
            sighting_seen_ago: 'Seen {t} ago',
            sighting_locate: 'Show spot',
            guides_intro_title: 'Tourist Bus Mode',
            guides_intro_sub: 'Quick guides to get around Mazatlán for $13–$16 MXN (~$0.70–$0.85 USD) instead of overpaying for short rides.',
            guides_launch_btn: 'Show which bus to take on map',
            routes_nearby_btn: 'Nearby',
            routes_nearby_title: 'Center on your GPS location and show routes within 500 m',
            stop_routes_label: 'Routes here:',
            stop_routes_none: 'Verified transit stop',
            stop_from_here_btn: 'Start here',
            stop_to_here_btn: 'Go here',
            legend_compare_title: 'Compared routes',
            legend_transfer_title: 'Transfer trip',
            pwd_len: '8+ chars',
            pwd_upper: '1 uppercase',
            pwd_lower: '1 lowercase',
            pwd_digit: '1 number',
            pwd_symbol: '1 symbol (!@#)',
            reg_user_invalid: '⚠️ No spaces or accents: use only letters, numbers, . _ or -',
            reg_submit_direct: 'Create account',
            pulse_empty_notices: 'No active roadblocks or urgent alerts right now.',
            close_word: 'Close',
            footer_rights: '© 2026 Don Rutero · All rights reserved',
            stop_qr_btn: 'View stop QR code',
            nav_donate_title: 'Support project (Donate)',
            compare_btn_title: 'Show 2 or 3 routes together on the map to compare crossings',
            fab_traffic_title: 'Show or hide traffic in Mazatlán'
        }
    };

    function isEn() {
        return currentLang === 'en';
    }

    function getLang() {
        return currentLang;
    }

    function formatTemplate(template, vars) {
        if (!vars) return template;
        return String(template).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
    }

    function t(key, vars) {
        const dict = STRINGS[currentLang] || STRINGS.es;
        const raw = dict[key] !== undefined ? dict[key] : (STRINGS.es[key] !== undefined ? STRINGS.es[key] : key);
        return formatTemplate(raw, vars);
    }

    function translateCompass(esCompass) {
        if (!isEn()) return esCompass;
        const map = {
            'Norte': 'North',
            'Noreste': 'Northeast',
            'Este': 'East',
            'Sureste': 'Southeast',
            'Sur': 'South',
            'Suroeste': 'Southwest',
            'Oeste': 'West',
            'Noroeste': 'Northwest'
        };
        return map[esCompass] || esCompass;
    }

    function translateStopCategory(esCat) {
        if (!isEn()) return esCat;
        const map = {
            'Centro Educativo / Campus': 'School / Campus',
            'Hospital / Centro Médico': 'Hospital / Medical Center',
            'Salud / Farmacia': 'Health / Pharmacy',
            'Restaurante / Comida': 'Restaurant / Food',
            'Hotel / Zona Costera': 'Hotel / Beachfront',
            'Parque / Plaza Pública': 'Park / Public Square',
            'Punto Turístico / Cultura': 'Tourist Spot / Culture',
            'Templo / Iglesia': 'Church / Temple',
            'Gobierno / Servicio Público': 'Government / Public Office',
            'Deporte / Gimnasio': 'Sports / Gym',
            'Comercio / Plaza Comercial': 'Shopping / Mall',
            'Terminal / Transporte': 'Terminal / Transit',
            'Sucursal Bancaria': 'Bank / ATM',
            'Estación de Servicio': 'Gas Station',
            'Refaccionaria / Industria': 'Auto Parts / Industry',
            'Colonia / Zona': 'Neighborhood / Area',
            'Calle / Vialidad': 'Street / Avenue',
            'Parada / Punto de Referencia': 'Bus Stop / Landmark'
        };
        return map[esCat] || esCat;
    }

    function translateRouteDescription(rawDesc) {
        if (!rawDesc || typeof rawDesc !== 'string') return '';
        const trimmed = rawDesc.trim();
        if (!trimmed || !isEn()) return trimmed;

        if (/^(?:Ruta de )?Autob[uú]s urbano en Mazatl[aá]n\.?$/i.test(trimmed)) {
            return 'City bus route in Mazatlán';
        }

        const studioMatch = trimmed.match(/^Ruta trazada interactivamente desde el Studio con (\d+) puntos GPS y (\d+) paradas(\.?)$/i);
        if (studioMatch) {
            return `Route mapped interactively in Studio with ${studioMatch[1]} GPS points and ${studioMatch[2]} stops${studioMatch[3]}`;
        }

        let out = trimmed;

        // Longer, specific landmarks & phrases first so proper place names stay intact
        const rules = [
            [/\bCentro de Convenciones\b/g, 'Convention Center'],
            [/\bCentro Hist[oó]rico\b/g, 'Historic Downtown'],
            [/\bEmbarcadero Isla de la Piedra\b/g, 'Stone Island Ferry Pier'],
            [/\bTerminal de Cruceros\b/g, 'Cruise Terminal'],
            [/\bParque Industrial Bonfil\b/g, 'Bonfil Industrial Park'],
            [/\bMonumento al Pescador\b/g, "Fisherman's Monument"],
            [/\bHospital Margarita Maza\b/g, 'Margarita Maza Hospital'],
            [/\bHospital General\b/g, 'General Hospital'],
            [/\bCentral de Autobuses\b/g, 'Main Bus Terminal'],
            [/\bCentral Camionera\b/g, 'Main Bus Terminal'],
            [/\bMercado Pino Su[aá]rez\b/g, 'Pino Suárez Market'],
            [/\bMercado Juan Carrasco\b/g, 'Juan Carrasco Market'],
            [/\bMercado Flores Mag[oó]n\b/g, 'Flores Magón Market'],
            [/\bPante[oó]n Renacimiento\b/g, 'Renacimiento Cemetery'],
            [/\bGran Acuario\b/g, 'Grand Aquarium'],
            [/\bCruz Roja\b/g, 'Red Cross'],
            [/\bPlaza de Toros\b/g, 'Bullring'],
            [/\bUAS Medicina\b/g, 'UAS Medical School'],
            [/\btoda la Zona Dorada\b/g, 'the entire Golden Zone'],
            [/\bZona Dorada\b/g, 'Golden Zone'],
            [/\blas playas de Cerritos\b/gi, 'Cerritos beaches'],
            [/\bla zona hotelera\b/gi, 'the hotel zone'],
            [/\bla zona norte\b/gi, 'the north zone'],
            [/\bla zona sur\b/gi, 'the south zone'],
            [/\bRuta de [ÁA]guilas del Pac[ií]fico\b/g, 'Águilas del Pacífico route'],
            [/^Una de las troncales principales:/, 'One of the main trunk routes:'],
            [/\bCatedral\b/g, 'Cathedral'],
            [/\bEmbarcadero\b/g, 'Ferry Pier'],

            // Action verbs & directional phrases
            [/\bSale de la zona de\b/g, 'Departs from the area around'],
            [/\bSale del\b/g, 'Departs from'],
            [/\bSale de\b/g, 'Departs from'],
            [/\bBaja de\b/g, 'Heads down from'],
            [/\bSube desde\b/g, 'Heads up from'],
            [/\bCruza desde\b/g, 'Crosses from'],
            [/\bVa de\b/g, 'Runs from'],
            [/\bRecorre del Centro\b/g, 'Runs from Downtown'],
            [/\bRecorre\b/g, 'Covers'],
            [/\bConecta el Centro\b/g, 'Connects Downtown'],
            [/\bConecta\b/g, 'Connects'],
            [/\bEnlaza el Centro\b/g, 'Links Downtown'],
            [/\bEnlaza\b/g, 'Links'],
            [/\bUne el Centro\b/g, 'Links Downtown'],
            [/\bUne\b/g, 'Links'],
            [/\bPasando por\b/g, 'Passing through'],
            [/\bpasando por\b/g, 'passing through'],
            [/^Pasa por\b/g, 'Passes through'],
            [/\bpasa por el\b/g, 'passes by'],
            [/\bpasa por la\b/g, 'passes by'],
            [/\bpasa por\b/g, 'passes through'],
            [/\bbajando por\b/g, 'heading down via'],
            [/\bcruzando\b/g, 'crossing'],
            [/\bdirecto hacia\b/g, 'straight toward'],
            [/\bpor todo el\b/g, 'along the entire'],
            [/\by llega al\b/g, 'and reaches'],
            [/\bDesde\b/g, 'From'],
            [/\bdesde\b/g, 'from'],
            [/\bhasta el\b/g, 'to'],
            [/\bhasta la\b/g, 'to'],
            [/\bhasta\b/g, 'to'],
            [/\bhacia el\b/g, 'toward'],
            [/\bhacia la\b/g, 'toward'],
            [/\bhacia\b/g, 'toward'],

            // Articles tightly bound before known institutions or Downtown
            [/\bpor el (?=IMSS\b|ISSSTE\b|Pino Su[aá]rez\b)/g, 'via '],
            [/\bcon el (?=IMSS\b|ISSSTE\b)/g, 'with '],
            [/\by el (?=Pino Su[aá]rez Market\b|Mercado\b)/g, 'and '],
            [/\bal Centro\b/g, 'Downtown'],
            [/\bel Centro\b/g, 'Downtown'],
            [/\bCentro(?!(?:\s+(?:de|Hist[oó]rico|Educativo|Escolar|M[eé]dico|Comercial))\b)/g, 'Downtown'],

            // Generic connectors
            [/\bpor\b/g, 'via'],
            [/\bcon\b/g, 'with'],
            [/(?<=\s)[ye](?=\s)/g, 'and']
        ];

        for (let i = 0; i < rules.length; i++) {
            out = out.replace(rules[i][0], rules[i][1]);
        }

        return out.replace(/\s{2,}/g, ' ').trim();
    }

    function getLocalizedMenuModal(type, rCount, sCount) {
        if (!isEn()) return null;
        const routesNum = rCount || 38;
        const stopsNum = sCount || 545;

        const enModals = {
            guia_app: {
                title: 'How to use Don Rutero?',
                body: `1. Browse Routes, Guides & Fares:\nSearch by route name, neighborhood, beach or landmark, or tap quick filters (All, Favorites, Tourist, Guides, Downtown, Frequent). Switch Regular / Student at the top to see exact fares.\n\n2. Route Details, Direction & Stops:\nTap any route card to view its street-by-street path with directional arrows, schedule (~5:30 AM – 10:30 PM), stops timeline, QR code and WhatsApp share.\n\n3. "How to Go" Trip Planner:\nPick your Origin (GPS, search or tap on the map) and Destination (or one of the Mazatlán quick spots like Golden Zone, Gran Acuario, Plazuela Machado, Malecón or Cerritos). Choose your Max Walk (300 m / 500 m / 1 km) and sort by Best, Less Walk or Fastest.\n\n4. Live Community Pulse ("Just saw one!"):\nTap "Just saw one!" inside any route detail when you see that bus passing by—it stays visible for 15 minutes so other riders know where it is.`
            },
            faq: {
                title: 'Frequently Asked Questions',
                body: `• How many routes does Don Rutero cover?\n${routesNum} bus routes mapped street-by-street and ${stopsNum} verified stops across Downtown, Malecón, Golden Zone, Marina and Cerritos.\n\n• How much is the bus fare in Mazatlán?\nRegular fare ranges between $13.00 and $16.00 MXN (paid in cash directly to the driver; newer green A/C Alianza buses are usually $15–$16 MXN). Bring small bills or coins!\n\n• When do buses run?\nMost routes start around 5:30 AM and make their last runs between 9:30 PM and 10:30 PM, running roughly every 8 to 20 minutes.\n\n• Which bus goes along the Malecón & Golden Zone?\nSábalo Centro and Cerritos Juárez run right along Av. del Mar (Malecón) and Av. Camarón Sábalo (Golden Zone). Use the "Tourist" or "Guides" filters to view them immediately.\n\n• Do I need an account?\nNo account needed! Everything—routes, trip planner and live alerts—works immediately without signing in.`
            },
            transporte_mzt: {
                title: 'Mazatlán Bus Transit Guide',
                body: `Two main public bus groups operate in Mazatlán:\n\n• Alianza de Camiones (Green / White modern units):\nMost units have Air Conditioning and serve main coastal corridors (Malecón, Golden Zone, Marina, Cerritos), malls and Downtown.\n\n• Águilas del Pacífico (Red buses):\nTraditional buses connecting Downtown, Historic District, Juárez and residential neighborhoods.\n\nHelpful tips for visitors:\n- Always check direction arrows on the map: many coastal routes use parallel return streets.\n- Pay in Mexican Pesos (MXN) cash when boarding. Carry 10–20 peso coins/bills.\n- Board from the right curb: Don Rutero's planner tells you whether to board on your side of the street or cross over.`
            },
            acerca: {
                title: 'About Don Rutero',
                body: `Don Rutero is a free community urban transit guide built in Mazatlán, Sinaloa to help locals and travelers navigate city buses clearly.\n\nIncludes today:\n• ${routesNum} routes and ${stopsNum} georeferenced stops.\n• Street-by-street directional arrows & live Mazatlán traffic layer.\n• Smart direct & 1-transfer trip planner with walk distance controls.\n• Live community bus sightings and roadblock alerts.\n\n© 2026 Don Rutero · Mazatlán, Sinaloa.`
            },
            terminos: {
                title: 'Terms of Use',
                body: `Last updated: November 2026\n\n1. Informational nature of the service\nDon Rutero is a free community web platform designed to help browse approximate public bus routes, stops, and transfers in Mazatlán, Sinaloa. It is not officially affiliated with or operated by bus concessions, transit unions, or government authorities.\n\n2. Accuracy of routes, fares, traffic & citizen alerts\nRoute paths, bus stops, fares (regular and student), headways, traffic conditions, and live community reports ("Just saw one!", roadblocks, detours, or incidents) are for reference only and may change due to road closures, weather, detours, or operational decisions without prior notice.\n\n3. Acceptable use, accounts & Google sign-in\nUsers agree to use Don Rutero lawfully and respectfully, without posting false, offensive, or automated (spam) reports, impersonating others, or attempting to compromise site security. If you choose Google Sign-In, Google's Terms of Service also apply. Don Rutero may remove inaccurate notices or suspend accounts that misuse the platform.\n\n4. Voluntary donations\nFull use of the app is free. Any financial support via the "Support" section is completely voluntary and does not constitute payment for a service or commercial relationship.\n\n5. Intellectual property & attributions\n© 2026 Don Rutero. All rights reserved. Base map tiles and geocoding are provided by OpenStreetMap / Nominatim and its contributors.\n\n6. Limitation of liability\nThis platform is provided "as is" in Beta. Travel decisions remain solely the user's responsibility.`
            },
            privacidad: {
                title: 'Privacy Policy',
                body: `Last updated: November 2026\n\n1. Data we collect\n• Public browsing: You can look up routes, stops, traffic, and trip plans without creating an account or submitting personal information.\n• Google Sign-In (Google Identity Services): When you click "Continue with Google", Google authenticates your identity and shares only your verified email address and profile name (used for your initial username). Don Rutero never receives or stores your Google password or accesses your files or contacts.\n• Profile data: We store your username (editable in your profile), linked email, role, and registration timestamp.\n\n2. Location (GPS) & live reports\n• When using "My location" or "Track onboard (GPS)", coordinates are processed locally in your browser to center the map or alert you before your stop. We do not store a history of your trips.\n• When voluntarily submitting a bus sighting or roadblock/incident report, the app temporarily keeps only the event point/area in memory (15 minutes to 3 hours) without exposing your email or identity.\n\n3. Browser local storage\nYour device stores (via localStorage / Cache) your JWT session token, favorite routes, saved shortcuts, fare mode, and language preference.\n\n4. Third-party services\nWe use Google Identity Services (only if you sign in with Google) and OpenStreetMap / Nominatim for maps and geocoding. Don Rutero does not sell, rent, or share personal data with third parties for advertising.\n\n5. Account control & deletion\nYou can edit your username or permanently delete your account anytime from your profile modal, or contact us via "Report or Suggest route".`
            },
            legal: {
                title: 'Terms of Use & Privacy Policy',
                body: `© 2026 Don Rutero · All rights reserved.\nCheck the dedicated "Terms of use" and "Privacy policy" sections inside the main menu.`
            }
        };
        return enModals[type] || null;
    }

    function applyStaticTranslations() {
        document.documentElement.lang = currentLang;
        document.title = t('doc_title');

        document.querySelectorAll('.lang-switch-btn').forEach((btn) => {
            const active = btn.dataset.lang === currentLang;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        document.querySelectorAll('[data-i18n]').forEach((el) => {
            const key = el.getAttribute('data-i18n');
            if (key) el.textContent = t(key);
        });

        document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
            const key = el.getAttribute('data-i18n-placeholder');
            if (key) el.placeholder = t(key);
        });

        document.querySelectorAll('[data-i18n-title]').forEach((el) => {
            const key = el.getAttribute('data-i18n-title');
            if (key) el.title = t(key);
        });
    }

    function setLang(lang, options = {}) {
        const next = lang === 'en' ? 'en' : 'es';
        const changed = next !== currentLang;
        currentLang = next;
        try {
            localStorage.setItem(LANG_STORAGE_KEY, currentLang);
        } catch (_) {}

        applyStaticTranslations();

        if (!options.skipRerender && changed) {
            if (typeof updateDynamicCatalogStats === 'function') {
                updateDynamicCatalogStats(window._totalCatalogRoutes, window._totalCatalogStops);
            }
            if (typeof renderCompareRoutesBar === 'function') {
                renderCompareRoutesBar();
            }
            if (typeof updateRouteDisplay === 'function') {
                updateRouteDisplay();
            }
            if (typeof renderPlannerShortcuts === 'function') {
                renderPlannerShortcuts();
            }
            if ((window._tripMeta || (Array.isArray(window._tripRawCandidates) && window._tripRawCandidates.length > 0)) && typeof renderCalculatedTripResults === 'function') {
                renderCalculatedTripResults();
            }
            if (typeof Auth !== 'undefined' && typeof Auth.updateUI === 'function') {
                Auth.updateUI();
            }
            const loginSub = document.querySelector('#login-modal .auth-subtitle');
            if (loginSub) {
                loginSub.textContent = window._googleOnlyAuthMode ? t('login_sub_google') : t('login_sub_default');
            }
            const accountTitle = document.getElementById('account-username');
            if (accountTitle && (typeof Auth === 'undefined' || !Auth.user || !Auth.user.username)) {
                accountTitle.textContent = t('acc_title_default');
            }
            const donationModal = document.getElementById('donation-modal');
            if (donationModal && donationModal.style.display === 'flex' && typeof openDonationModal === 'function') {
                openDonationModal();
            }
            const infoModal = document.getElementById('info-modal');
            if (infoModal && infoModal.style.display === 'flex' && window._activeInfoModalType && typeof showMenuModal === 'function') {
                showMenuModal(window._activeInfoModalType);
            }
            if (typeof window._refreshI18nDynamicForms === 'function') {
                window._refreshI18nDynamicForms();
            }
            if (typeof renderCityLiveBanner === 'function') {
                renderCityLiveBanner();
            }
            if (window._activeDetailRouteId && typeof allRoutes !== 'undefined') {
                const activeRoute = allRoutes.find(r => Number(r.id) === Number(window._activeDetailRouteId));
                if (activeRoute && typeof showDetailPanel === 'function') {
                    showDetailPanel(activeRoute, activeRoute.stopsList || [], null, activeRoute.coordinatesList || null);
                }
            }
        }
    }

    window.DonRuteroI18n = {
        getLang,
        isEn,
        t,
        translateCompass,
        translateStopCategory,
        translateRouteDescription,
        setLang,
        applyStaticTranslations,
        getLocalizedMenuModal
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyStaticTranslations);
    } else {
        applyStaticTranslations();
    }
})();
