package app.yammit.data

/** Testi dell'interfaccia in italiano, inglese, spagnolo e portoghese. */
object UiStrings {
    val LANGS = listOf("it", "en", "es", "pt")

    private val S: Map<String, List<String>> = mapOf(
        // chiave -> [it, en, es, pt]
        "tab_events" to listOf("Eventi", "Events", "Eventos", "Eventos"),
        "tab_favorites" to listOf("Preferiti", "Favourites", "Favoritos", "Favoritos"),
        "tab_news" to listOf("Novità", "What's new", "Novedades", "Novidades"),
        "tab_settings" to listOf("Impostazioni", "Settings", "Ajustes", "Definições"),
        "search_hint" to listOf("Cerca una festa, un paese…", "Search a festival, a town…", "Busca una fiesta, un pueblo…", "Procure uma festa, uma localidade…"),
        "filters" to listOf("Filtri", "Filters", "Filtros", "Filtros"),
        "when" to listOf("Quando", "When", "Cuándo", "Quando"),
        "category" to listOf("Categoria", "Category", "Categoría", "Categoria"),
        "place" to listOf("Paese", "Town", "Pueblo", "Localidade"),
        "sort" to listOf("Ordina", "Sort", "Ordenar", "Ordenar"),
        "all_categories" to listOf("Tutte le categorie", "All categories", "Todas las categorías", "Todas as categorias"),
        "all_places" to listOf("Tutti i paesi", "All towns", "Todos los pueblos", "Todas as localidades"),
        "range_upcoming" to listOf("In arrivo", "Upcoming", "Próximos", "Em breve"),
        "range_weekend" to listOf("Questo fine settimana", "This weekend", "Este fin de semana", "Este fim de semana"),
        "range_week" to listOf("Prossimi 7 giorni", "Next 7 days", "Próximos 7 días", "Próximos 7 dias"),
        "range_custom" to listOf("Data o periodo", "Date or period", "Fecha o período", "Data ou período"),
        "sort_next" to listOf("Prima i prossimi", "Next first", "Primero los próximos", "Primeiro os próximos"),
        "sort_recent" to listOf("Ultimi aggiunti", "Recently added", "Últimos añadidos", "Últimos adicionados"),
        "sort_alpha" to listOf("Ordine alfabetico", "Alphabetical", "Orden alfabético", "Ordem alfabética"),
        "from_date" to listOf("Dal", "From", "Desde", "De"),
        "to_date" to listOf("Al", "To", "Hasta", "Até"),
        "clear_filters" to listOf("Azzera filtri", "Clear filters", "Borrar filtros", "Limpar filtros"),
        "loading" to listOf("Carico gli eventi…", "Loading events…", "Cargando eventos…", "A carregar eventos…"),
        "loading_detail" to listOf("Carico la scheda…", "Loading event…", "Cargando ficha…", "A carregar ficha…"),
        "retry" to listOf("Riprova", "Retry", "Reintentar", "Tentar novamente"),
        "network_error" to listOf("Server non raggiungibile. Controlla la connessione e riprova.", "Server unreachable. Check your connection and try again.", "Servidor no disponible. Comprueba la conexión e inténtalo de nuevo.", "Servidor indisponível. Verifique a ligação e tente novamente."),
        "no_events" to listOf("Nessun evento con questi filtri.", "No events with these filters.", "Ningún evento con estos filtros.", "Nenhum evento com estes filtros."),
        "no_favorites" to listOf("Nessun evento tra i preferiti. Tocca il cuore su un evento.", "No favourite events yet. Tap the heart on an event.", "Aún no hay eventos favoritos. Toca el corazón en un evento.", "Ainda não há eventos favoritos. Toque no coração de um evento."),
        "results" to listOf("eventi", "events", "eventos", "eventos"),
        "prev_page" to listOf("Precedente", "Previous", "Anterior", "Anterior"),
        "next_page" to listOf("Successiva", "Next", "Siguiente", "Seguinte"),
        "page_of" to listOf("Pagina {x} di {y}", "Page {x} of {y}", "Página {x} de {y}", "Página {x} de {y}"),
        "today" to listOf("Oggi", "Today", "Hoy", "Hoje"),
        "tomorrow" to listOf("Domani", "Tomorrow", "Mañana", "Amanhã"),
        "all_day" to listOf("Tutto il giorno", "All day", "Todo el día", "Todo o dia"),
        "description" to listOf("Descrizione", "Description", "Descripción", "Descrição"),
        "remind_me" to listOf("Ricordamelo", "Remind me", "Recuérdamelo", "Lembrar-me"),
        "reminders_title" to listOf("Promemoria", "Reminders", "Recordatorios", "Lembretes"),
        "reminder_day_before" to listOf("Il giorno prima (ore 09:00)", "The day before (09:00)", "El día anterior (09:00)", "No dia anterior (09:00)"),
        "reminder_day_same" to listOf("Il giorno stesso (ore 09:00)", "The same day (09:00)", "El mismo día (09:00)", "No próprio dia (09:00)"),
        "reminder_30min" to listOf("30 minuti prima", "30 minutes before", "30 minutos antes", "30 minutos antes"),
        "reminder_30min_allday" to listOf("Non disponibile per eventi tutto il giorno", "Not available for all-day events", "No disponible para eventos de todo el día", "Indisponível para eventos de todo o dia"),
        "save" to listOf("Salva", "Save", "Guardar", "Guardar"),
        "cancel" to listOf("Annulla", "Cancel", "Cancelar", "Cancelar"),
        "reminders_saved" to listOf("Promemoria salvato", "Reminder saved", "Recordatorio guardado", "Lembrete guardado"),
        "reminders_removed" to listOf("Promemoria rimosso", "Reminder removed", "Recordatorio eliminado", "Lembrete removido"),
        "favorite_add" to listOf("Aggiungi ai preferiti", "Add to favourites", "Añadir a favoritos", "Adicionar aos favoritos"),
        "favorite_remove" to listOf("Togli dai preferiti", "Remove from favourites", "Quitar de favoritos", "Remover dos favoritos"),
        "add_calendar" to listOf("Aggiungi al calendario", "Add to calendar", "Añadir al calendario", "Adicionar ao calendário"),
        "open_maps" to listOf("Indicazioni", "Directions", "Cómo llegar", "Como chegar"),
        "open_site" to listOf("Apri sul sito", "Open on website", "Abrir en la web", "Abrir no site"),
        "share" to listOf("Condividi", "Share", "Compartir", "Partilhar"),
        "share_chooser" to listOf("Condividi evento", "Share event", "Compartir evento", "Partilhar evento"),
        "link_copied" to listOf("Link copiato negli appunti", "Link copied to clipboard", "Enlace copiado al portapapeles", "Ligação copiada para a área de transferência"),
        "back" to listOf("Indietro", "Back", "Atrás", "Voltar"),
        "refresh" to listOf("Ricarica", "Refresh", "Actualizar", "Atualizar"),
        "language" to listOf("Lingua", "Language", "Idioma", "Idioma"),
        "notifications" to listOf("Notifiche", "Notifications", "Notificaciones", "Notificações"),
        "notif_new_events" to listOf("Notifica nuovi eventi", "Notify new events", "Avisar de nuevos eventos", "Notificar novos eventos"),
        "notif_new_events_hint" to listOf("Controllo periodico del cartellone: ti avviso quando viene aggiunto un evento nuovo.", "Periodic board check: I notify you when a new event is added.", "Revisión periódica del cartel: te aviso cuando se añade un evento nuevo.", "Verificação periódica do cartaz: aviso quando é adicionado um evento novo."),
        "notif_reminders_hint" to listOf("I promemoria si impostano dalla scheda di ogni evento: giorno prima, giorno stesso e 30 minuti prima.", "Reminders are set from each event page: day before, same day and 30 minutes before.", "Los recordatorios se configuran en cada evento: día anterior, mismo día y 30 minutos antes.", "Os lembretes definem-se na ficha de cada evento: dia anterior, próprio dia e 30 minutos antes."),
        "notif_permission" to listOf("Permesso notifiche", "Notification permission", "Permiso de notificaciones", "Permissão de notificações"),
        "notif_granted" to listOf("Notifiche attive", "Notifications enabled", "Notificaciones activas", "Notificações ativas"),
        "notif_denied" to listOf("Notifiche disattivate: tocca per attivarle", "Notifications off: tap to enable", "Notificaciones desactivadas: toca para activarlas", "Notificações desativadas: toque para ativar"),
        "notif_open_settings" to listOf("Apri impostazioni notifiche", "Open notification settings", "Abrir ajustes de notificaciones", "Abrir definições de notificações"),
        "news_empty" to listOf("Nessuna novità per ora.", "Nothing new yet.", "Ninguna novedad por ahora.", "Nenhuma novidade por agora."),
        "news_title" to listOf("Novità YammIT!", "YammIT! news", "Novedades YammIT!", "Novidades YammIT!"),
        "app_version" to listOf("Versione app", "App version", "Versión de la app", "Versão da app"),
        "update_title" to listOf("Nuova versione {v}", "New version {v}", "Nueva versión {v}", "Nova versão {v}"),
        "update_text" to listOf("È disponibile un aggiornamento di YammIT!. L'app scarica l'APK, verifica l'integrità e apre l'installazione: Android chiederà conferma.", "An update for YammIT! is available. The app downloads the APK, checks its integrity and opens the installer: Android will ask for confirmation.", "Hay una actualización de YammIT!. La app descarga el APK, comprueba la integridad y abre la instalación: Android pedirá confirmación.", "Está disponível uma atualização do YammIT!. A app descarrega o APK, verifica a integridade e abre a instalação: o Android pedirá confirmação."),
        "update_now" to listOf("Aggiorna ora", "Update now", "Actualizar ahora", "Atualizar agora"),
        "later" to listOf("Più tardi", "Later", "Más tarde", "Mais tarde"),
        "downloading" to listOf("Download {p}%…", "Download {p}%…", "Descarga {p}%…", "Transferência {p}%…"),
        "loading_changelog" to listOf("Carico le novità…", "Loading news…", "Cargando novedades…", "A carregar novidades…"),
        "changelog_error" to listOf("Impossibile leggere le novità.", "Unable to load news.", "No se pudieron cargar las novedades.", "Não foi possível carregar as novidades."),
        "source_ai" to listOf("Caricato o aggiornato automaticamente", "Added or updated automatically", "Cargado o actualizado automáticamente", "Adicionado ou atualizado automaticamente"),
        "open_link" to listOf("Apri link", "Open link", "Abrir enlace", "Abrir link"),
        "favorites_tab_empty_hint" to listOf("Salva gli eventi che ti interessano e li ritrovi qui.", "Save events you like and find them here.", "Guarda los eventos que te interesen y los encontrarás aquí.", "Guarde os eventos de que gosta e encontre-os aqui."),
        "app_tagline" to listOf("penisola sorrentina e dintorni", "Sorrento peninsula & surroundings", "península sorrentina y alrededores", "península sorrentina e arredores"),
        "done" to listOf("Fatto", "Done", "Hecho", "Concluído"),
        "results_count" to listOf("{n} eventi", "{n} events", "{n} eventos", "{n} eventos"),
        "notifications_off_banner" to listOf("Attiva le notifiche per ricevere nuovi eventi e promemoria.", "Turn on notifications to get new events and reminders.", "Activa las notificaciones para recibir nuevos eventos y recordatorios.", "Ative as notificações para receber novos eventos e lembretes."),
        "enable" to listOf("Attiva", "Enable", "Activar", "Ativar"),
        "reminder_past" to listOf("Orario già passato", "Time already passed", "Hora ya pasada", "Hora já passada"),
        "reminders_desc" to listOf("Scegli quando vuoi essere avvisato.", "Choose when you want to be notified.", "Elige cuándo quieres recibir el aviso.", "Escolha quando quer ser avisado."),
        "calendar_error" to listOf("Nessuna app calendario disponibile.", "No calendar app available.", "No hay app de calendario disponible.", "Nenhuma app de calendário disponível."),
        "website" to listOf("Sito web", "Website", "Sitio web", "Sítio web"),
        "exact_alarm_title" to listOf("Promemoria esatti", "Exact reminders", "Recordatorios exactos", "Lembretes exatos"),
        "exact_alarm_hint" to listOf("Per i promemoria 30 minuti prima con precisione, consenti gli allarmi esatti.", "For precise 30-minute reminders, allow exact alarms.", "Para recordatorios precisos de 30 minutos, permite las alarmas exactas.", "Para lembretes precisos de 30 minutos, permita alarmes exatos."),
        "exact_alarm_enable" to listOf("Consenti allarmi esatti", "Allow exact alarms", "Permitir alarmas exactas", "Permitir alarmes exatos"),
        "about_section" to listOf("Informazioni", "About", "Información", "Informações"),
        // categorie
        "cat_tombolata" to listOf("Tombolata scostumata", "Cheeky bingo", "Bingo atrevido", "Tómbola atrevida"),
        "cat_presepe-vivente" to listOf("Presepe vivente", "Living nativity", "Belén viviente", "Presépio vivo"),
        "cat_concerti" to listOf("Concerti", "Concerts", "Conciertos", "Concertos"),
        "cat_brunch-natalizi" to listOf("Brunch natalizi", "Christmas brunches", "Brunch navideños", "Brunch de Natal"),
        "cat_cenoni-capodanno" to listOf("Cenoni di Capodanno", "New Year's Eve dinners", "Cenas de Nochevieja", "Jantares de Passagem de Ano"),
        "cat_sagra" to listOf("Sagre ed eventi culinari", "Food festivals & culinary events", "Fiestas gastronómicas y eventos culinarios", "Festas gastronómicas e eventos culinários"),
        "cat_musica" to listOf("Musica", "Music", "Música", "Música"),
        "cat_mercato" to listOf("Mercato", "Markets", "Mercadillo", "Mercado"),
        "cat_natale" to listOf("Natale", "Christmas", "Navidad", "Natal"),
        "cat_sport" to listOf("Sport", "Sport", "Deporte", "Desporto"),
        "cat_spettacolo" to listOf("Spettacolo", "Shows", "Espectáculos", "Espectáculos"),
        "cat_evento" to listOf("Evento", "Event", "Evento", "Evento"),
        // notifiche di sistema
        "channel_events" to listOf("Nuovi eventi", "New events", "Nuevos eventos", "Novos eventos"),
        "channel_reminders" to listOf("Promemoria eventi", "Event reminders", "Recordatorios de eventos", "Lembretes de eventos"),
        "notif_new_title" to listOf("Nuovi eventi in cartellone", "New events on the board", "Nuevos eventos en el cartel", "Novos eventos no cartaz"),
        "notif_new_one" to listOf("Nuovo evento: {title}", "New event: {title}", "Nuevo evento: {title}", "Novo evento: {title}"),
        "notif_new_many" to listOf("{n} nuovi eventi, tra cui {title}", "{n} new events, including {title}", "{n} eventos nuevos, entre ellos {title}", "{n} novos eventos, incluindo {title}"),
        "notif_reminder_title_before" to listOf("Domani: {title}", "Tomorrow: {title}", "Mañana: {title}", "Amanhã: {title}"),
        "notif_reminder_title_same" to listOf("Oggi: {title}", "Today: {title}", "Hoy: {title}", "Hoje: {title}"),
        "notif_reminder_title_30" to listOf("Tra 30 minuti: {title}", "In 30 minutes: {title}", "En 30 minutos: {title}", "Daqui a 30 minutos: {title}"),
        "notif_reminder_body" to listOf("{when}{where}", "{when}{where}", "{when}{where}", "{when}{where}"),
        "notif_reminder_where" to listOf(" · {place}", " · {place}", " · {place}", " · {place}"),
        "not_available" to listOf("Non disponibile", "Not available", "No disponible", "Indisponível"),
    )

    fun t(lang: String, key: String): String {
        val arr = S[key] ?: return key
        val idx = when (lang) {
            "en" -> 1
            "es" -> 2
            "pt" -> 3
            else -> 0
        }
        return arr.getOrElse(idx) { arr[0] }
    }

    fun t(lang: String, key: String, vararg args: Pair<String, String>): String {
        var out = t(lang, key)
        for ((k, v) in args) out = out.replace("{$k}", v)
        return out
    }
}
