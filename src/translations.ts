export type LangType = 'en' | 'ml';

export interface RecommendedZikrItem {
  title: string;
  arabic: string;
  target: number;
  unlimited: boolean;
  category: string;
  mode: 'counter' | 'reader';
}

export interface IslamicEvent {
  key: string;
  title: string;
  significance: string;
  recommendedZikrs: RecommendedZikrItem[];
}

export const TRANSLATIONS = {
  en: {
    tab_home: 'Home',
    tab_counter: 'Counter',
    tab_library: 'Library',
    tab_history: 'History',
    tab_settings: 'Settings',
    greeting_morning: 'Good morning',
    greeting_afternoon: 'Good afternoon',
    greeting_evening: 'Good evening',
    greeting_night: 'Good night',
    hijri_label: 'Hijri:',
    next_prayer: 'Next:',
    remaining: 'remaining',
    at: 'at',
    qiblah: 'Qiblah:',
    from_north: 'from North',
    tile_daily: 'Daily Dhikr',
    tile_morning: 'Morning',
    tile_evening: 'Evening',
    tile_friday: 'Friday',
    tile_ramadan: 'Ramadan',
    tile_laylatul_qadr: 'Laylat al-Qadr',
    tile_swalath: 'Salawat',
    tile_dua: 'Duas',
    tile_mowlid: 'Mawlid',
    tile_quran: 'Quranic Duas',
    tile_hajj_umrah: 'Hajj & Umrah',
    tile_protection: 'Protection',
    tile_arafa: 'Day of Arafa',
    tile_custom: 'Custom Library',
    tile_favorites: 'Favorites',
    tile_counter: 'Digital Counter',
    tile_recent: 'Recent Recitations',
    tile_import: 'Import Zikr',
    share_blessing_title: 'Share the Blessing',
    share_blessing_quote: '"Whoever guides someone to goodness will have a reward like that of its doer." (Prophet Muhammad ﷺ - Sahih Muslim)',
    share_button: 'Share Etsabeeh App',
    completed: 'completed',
    auto_saved: 'Auto-saved instantly',
    milestone_reached: 'Milestone reached',
    reset: 'Reset',
    favorite: 'Favorite',
    favorited: 'Favorited',
    minus_1: 'Minus 1',
    add_manually: 'Add manually',
    start_auto_add: 'Start Auto Add',
    stop_auto: 'Stop Auto',
    speed: 'Speed',
    speed_fast: 'Fast',
    speed_normal: 'Normal',
    speed_calm: 'Calm',
    click_edit_count: 'Click to edit count manually',
    set_count: 'Set count...',
    save: 'Save',
    add_custom: 'Add Custom...',
    custom_amount_placeholder: 'e.g. 50',
    add: 'Add',
    no_arabic_counter: 'Add Arabic text in Library',
    library_title: 'Dhikr Library',
    search_placeholder: 'Search Arabic or title...',
    all_filter: 'All',
    recent_filter: 'Recent',
    favorites_filter: 'Favorites',
    sunnimanzil_filter: 'Sunni Manzil',
    tile_sunnimanzil: 'Sunni Manzil',
    add_new_zikr: 'Add New Zikr',
    no_zikr_found: 'No zikr found for this filter.',
    import_zikr_title: 'Import Zikr',
    import_zikr_desc: 'Paste lines or scan from photo.',
    import_placeholder: 'Paste multiple lines, one zikr per line...',
    empty_library_add: 'Add New Zikr',
    history_title: 'Spiritual Goal Badges',
    today: 'Today',
    weekly: 'Weekly',
    monthly: 'Monthly',
    streak: 'Streak',
    day_streak: 'day',
    seven_day_flow: 'Seven Day Dhikr Flow',
    badge_streak_7: '7 day consistent dhikr streak',
    badge_100_today: '100 today',
    badge_1000_month: '1000 month',
    badge_most_recited: 'Most recited:',
    theme_section: 'Theme',
    theme_light: 'light',
    theme_dark: 'dark',
    theme_emerald: 'emerald',
    theme_gold: 'gold',
    experience_section: 'Counter Experience',
    sound_click: 'Sound click',
    haptic_feedback: 'Haptic feedback',
    global_click_sound: 'Global click sounds',
    reminder_section: 'Daily Reminder Notifications',
    reminder_desc: 'Enable reminders for your chosen dhikr moments. Works best when installed as a PWA.',
    enable_notifications: 'Enable notifications',
    notifications_enabled: 'Notifications enabled',
    account_section: 'Account and Sync',
    account_desc: 'Offline mode — all progress stays on this device. Export a backup anytime.',
    offline_section: 'Offline Support',
    offline_desc: 'Your dhikr library, counters, history, and settings are stored locally for offline access.',
    install_section: 'Install Etsabeeh',
    install_running_standalone: 'Etsabeeh is successfully installed and running in App mode! 🎉',
    install_desc: 'Install Etsabeeh on your device for fast offline access, full-screen view, and daily reminder notifications.',
    install_ios_btn: 'How to Install on iOS (iPhone/iPad)',
    install_android_btn: 'Install Etsabeeh App',
    install_generic_btn: 'How to Install Etsabeeh',
    add_title_prompt: 'Add New Zikr',
    edit_title_prompt: 'Edit Zikr',
    general_info_header: 'General Info',
    field_title: 'Zikr Title',
    field_category: 'Category',
    recitation_text_header: 'Mode & Recitation Text',
    field_mode: 'Interaction Mode',
    mode_counter_btn: 'Tasbeeh Counter',
    mode_reader_btn: 'Reader / Recitation',
    field_arabic_short: 'Arabic Text (Short Preview)',
    field_arabic_full: 'Full Recitation Text (Complete Surah/Dua)',
    settings_notes_header: 'Settings & Notes',
    field_counter_target: 'Counter Target',
    field_target_unlimited: 'Infinite (No limit)',
    field_target_recitations: 'Target Recitations',
    field_reminder_time: 'Daily Reminder Time',
    field_notes: 'Personal Notes / Virtues',
    cancel: 'Cancel',
    save_changes: 'Save Changes',
    add_zikr_btn: 'Add Zikr',
    spiritual_importance_title: "Today's Spiritual Importance 🌟",
    recommended_dhikr: 'Recommended Dhikr',
    start_reciting: 'Start Reciting',
    dismiss: 'Dismiss',
    how_to_install_title: 'How to Install Etsabeeh App 📱',
    ios_install_intro: 'Follow these simple steps on Safari browser:',
    ios_step_1: 'Tap the Share button at the bottom of Safari (⎙).',
    ios_step_2: 'Scroll down the share sheet menu and select "Add to Home Screen" (+).',
    ios_step_3: 'Tap "Add" in the top-right corner to place it on your Home screen.',
    android_install_intro: 'To install Etsabeeh on your Android device or Chrome browser:',
    android_step_1: 'Tap the Menu button (three dots) in the top-right corner of Chrome browser.',
    android_step_2: 'Select "Install app" or "Add to Home screen".',
    android_step_3: 'Confirm the prompt. Etsabeeh will be added to your home screen.',
    close: 'Close',
    language_setting_title: 'App Language'
  },
  ml: {
    tab_home: 'ഹോം',
    tab_counter: 'കൗണ്ടർ',
    tab_library: 'ലൈബ്രറി',
    tab_history: 'ചരിത്രം',
    tab_settings: 'സെറ്റിംഗ്സ്',
    greeting_morning: 'സുപ്രഭാതം',
    greeting_afternoon: 'ശുഭ ഉച്ചനേരം',
    greeting_evening: 'ശുഭ സായാഹ്നം',
    greeting_night: 'ശുഭ രാത്രി',
    hijri_label: 'ഹിജ്റ:',
    next_prayer: 'അടുത്തത്:',
    remaining: 'ബാക്കിയുണ്ട്',
    at: 'സമയം',
    qiblah: 'ഖിബ്‌ല:',
    from_north: 'വടക്ക് നിന്ന്',
    tile_daily: 'ദിനചര്യ ദിക്റുകൾ',
    tile_morning: 'രാവിലെ',
    tile_evening: 'വൈകുന്നേരം',
    tile_friday: 'വെള്ളിയാഴ്ച',
    tile_ramadan: 'റമദാൻ',
    tile_laylatul_qadr: 'ലൈലത്തുൽ ഖദ്ർ',
    tile_swalath: 'സ്വലാത്ത്',
    tile_dua: 'ദുആകൾ',
    tile_mowlid: 'മൗലിദ്',
    tile_quran: 'ഖുർആനിലെ ദുആകൾ',
    tile_hajj_umrah: 'ഹജ്ജ് & ഉംറ',
    tile_protection: 'സംരക്ഷണം',
    tile_arafa: 'അറഫാ ദിനം',
    tile_custom: 'വ്യക്തിഗത ലൈബ്രറി',
    tile_favorites: 'പ്രിയപ്പെട്ടവ',
    tile_counter: 'ഡിജിറ്റൽ കൗണ്ടർ',
    tile_recent: 'സമീപകാലത്ത് ചെയ്തവ',
    tile_import: 'ഇമ്പോർട്ട് ചെയ്യുക',
    share_blessing_title: 'നന്മ പങ്കുവെക്കുക',
    share_blessing_quote: '"ആരെങ്കിലും ഒരു നന്മയിലേക്ക് വഴി കാണിച്ചാൽ, അത് ചെയ്തവന് ലഭിക്കുന്നത് പോലുള്ള പ്രതിഫലം അവനും ലഭിക്കും." (മുഹമ്മദ് നബി ﷺ - സ്വഹീഹ് മുസ്ലിം)',
    share_button: 'ഇത്സാബീഹ് ആപ്പ് പങ്കുവെക്കുക',
    completed: 'പൂർത്തിയായി',
    auto_saved: 'ഉടൻതന്നെ ഓട്ടോ സേവ് ചെയ്യപ്പെട്ടു',
    milestone_reached: 'നാഴികക്കല്ല് പൂർത്തിയായി',
    reset: 'റീസെറ്റ്',
    favorite: 'പ്രിയപ്പെട്ടത്',
    favorited: 'പ്രിയപ്പെട്ടതാക്കി',
    minus_1: 'കുറയ്ക്കുക 1',
    add_manually: 'കൂട്ടുക 1',
    start_auto_add: 'ഓട്ടോ കൗണ്ട് തുടങ്ങുക',
    stop_auto: 'ഓട്ടോ കൗണ്ട് നിർത്തുക',
    speed: 'വേഗത',
    speed_fast: 'വേഗതയേറിയത്',
    speed_normal: 'സാധാരണ',
    speed_calm: 'ശാന്തം',
    click_edit_count: 'കൗണ്ട് നേരിട്ട് എഡിറ്റ് ചെയ്യാൻ ക്ലിക്ക് ചെയ്യുക',
    set_count: 'കൗണ്ട് നിശ്ചയിക്കുക...',
    save: 'സേവ്',
    add_custom: 'ഇഷ്ടമുള്ളത്ര കൂട്ടുക...',
    custom_amount_placeholder: 'ഉദാ: 50',
    add: 'കൂട്ടുക',
    no_arabic_counter: 'ലൈബ്രറിയിൽ അറബിക് ടെക്സ്റ്റ് ചേർക്കുക',
    library_title: 'ദിക്ർ ലൈബ്രറി',
    search_placeholder: 'അറബിക്കിലോ തലക്കെട്ടിലോ തിരയുക...',
    all_filter: 'എല്ലാം',
    recent_filter: 'സമീപകാലം',
    favorites_filter: 'പ്രിയപ്പെട്ടവ',
    sunnimanzil_filter: 'സുന്നി മൻസിൽ',
    tile_sunnimanzil: 'സുന്നി മൻസിൽ',
    add_new_zikr: 'പുതിയ ദിക്ർ ചേർക്കുക',
    no_zikr_found: 'ഈ വിഭാഗത്തിൽ ദിക്റുകൾ ഒന്നും കണ്ടെത്തിയില്ല.',
    import_zikr_title: 'ഇമ്പോർട്ട് ചെയ്യുക',
    import_zikr_desc: 'വരികൾ ഇവിടെ പേസ്റ്റ് ചെയ്യുക.',
    import_placeholder: 'ഓരോ വരിയിലും ഓരോ ദിക്ർ വീതം ഇവിടെ പേസ്റ്റ് ചെയ്യുക...',
    empty_library_add: 'പുതിയ ദിക്ർ ചേർക്കുക',
    history_title: 'ആത്മീയ ലക്ഷ്യങ്ങൾ',
    today: 'ഇന്ന്',
    weekly: 'ആഴ്ചയിൽ',
    monthly: 'മാസത്തിൽ',
    streak: 'തുടർച്ചയായ ദിനങ്ങൾ',
    day_streak: 'ദിവസം',
    seven_day_flow: 'കഴിഞ്ഞ 7 ദിവസങ്ങളിലെ ദിക്ർ കൗണ്ടുകൾ',
    badge_streak_7: 'തുടർച്ചയായി 7 ദിവസത്തെ കൗണ്ടുകൾ',
    badge_100_today: 'ഇന്ന് 100 കൗണ്ടുകൾ',
    badge_1000_month: 'ഈ മാസം 1000 കൗണ്ടുകൾ',
    badge_most_recited: 'കൂടുതൽ തവണ ചെയ്തത്:',
    theme_section: 'തീം',
    theme_light: 'പകൽ',
    theme_dark: 'രാത്രി',
    theme_emerald: 'emerald',
    theme_gold: 'gold',
    experience_section: 'കൗണ്ടർ അനുഭവം',
    sound_click: 'ശബ്ദ ഫീഡ്‌ബാക്ക്',
    haptic_feedback: 'വൈബ്രേഷൻ ഫീഡ്‌ബാക്ക്',
    global_click_sound: 'എല്ലാ ബട്ടണുകൾക്കും ശബ്ദം',
    reminder_section: 'ദിനചര്യ ഓർമ്മപ്പെടുത്തൽ വിജ്ഞാപനങ്ങൾ',
    reminder_desc: 'നിങ്ങൾ തിരഞ്ഞെടുത്ത ദിക്റുകൾക്കായുള്ള ഓർമ്മപ്പെടുത്തലുകൾ ഓൺ ചെയ്യുക. പി.ഡബ്ല്യു.എ ഇൻസ്റ്റാൾ ചെയ്താൽ നന്നായി പ്രവർത്തിക്കും.',
    enable_notifications: 'വിജ്ഞാപനങ്ങൾ ഓൺ ചെയ്യുക',
    notifications_enabled: 'വിജ്ഞാപനങ്ങൾ ഓൺ ചെയ്തിരിക്കുന്നു',
    account_section: 'അക്കൗണ്ടും സിങ്ക് ചെയ്യലും',
    account_desc: 'ഓഫ്‌ലൈൻ മോഡ് — എല്ലാ പുരോഗതിയും ഈ ഉപകരണത്തിലാണ്. എപ്പോൾ വേണമെങ്കിലും ബാക്കപ്പ് എക്സ്‌പോർട്ട് ചെയ്യാം.',
    offline_section: 'ഓഫ്‌ലൈൻ പ്രവർത്തനം',
    offline_desc: 'നിങ്ങളുടെ ലൈബ്രറി, കൗണ്ടർ, ഹിസ്റ്ററി, സെറ്റിംഗ്സ് എന്നിവ ഓഫ്‌ലൈൻ ഉപയോഗത്തിനായി ലോക്കലായി സൂക്ഷിച്ചിരിക്കുന്നു.',
    install_section: 'ഇൻസ്റ്റാൾ ചെയ്യുക',
    install_running_standalone: 'ഇത്സാബീഹ് നിങ്ങളുടെ ഉപകരണത്തിൽ ആപ്പ് മോഡിൽ വിജയകരമായി ഇൻസ്റ്റാൾ ചെയ്തിരിക്കുന്നു! 🎉',
    install_desc: 'വേഗത്തിലുള്ള ഓഫ്‌ലൈൻ ഉപയോഗത്തിനും, മുഴുവൻ സ്ക്രീൻ കാഴ്ചയ്ക്കുമായി ഇത്സാബീഹ് ഇൻസ്റ്റാൾ ചെയ്യുക.',
    install_ios_btn: 'ഐ.ഓ.എസിൽ (iPhone/iPad) എങ്ങനെ ഇൻസ്റ്റാൾ ചെയ്യാം',
    install_android_btn: 'ഇത്സാബീഹ് ആപ്പ് ഇൻസ്റ്റാൾ ചെയ്യുക',
    install_generic_btn: 'ഇത്സാബീഹ് എങ്ങനെ ഇൻസ്റ്റാൾ ചെയ്യാം',
    add_title_prompt: 'പുതിയ ദിക്ർ ചേർക്കുക',
    edit_title_prompt: 'ദിക്ർ എഡിറ്റ് ചെയ്യുക',
    general_info_header: 'പൊതുവായ വിവരങ്ങൾ',
    field_title: 'ദിക്റിന്റെ പേര്',
    field_category: 'വിഭാഗം',
    recitation_text_header: 'രീതിയും അറബിക് വരികളും',
    field_mode: 'പ്രവർത്തന രീതി',
    mode_counter_btn: 'തസ്ബീഹ് കൗണ്ടർ',
    mode_reader_btn: 'വായന / പാരായണം',
    field_arabic_short: 'അറബിക് ടെക്സ്റ്റ് (ചെറിയ പ്രിവ്യൂ)',
    field_arabic_full: 'പൂർണ്ണമായ അറബിക് വരികൾ (സൂറത്ത്/ദുആ)',
    settings_notes_header: 'സെറ്റിംഗ്സും കുറിപ്പുകളും',
    field_counter_target: 'കൗണ്ടർ ടാർഗെറ്റ്',
    field_target_unlimited: 'പരിധിയില്ലാത്തത്',
    field_target_recitations: 'ലക്ഷ്യമാക്കിയ തവണകൾ',
    field_reminder_time: 'ഓർമ്മപ്പെടുത്തേണ്ട സമയം',
    field_notes: 'കുറിപ്പുകൾ / മഹത്വങ്ങൾ',
    cancel: 'ക്ലാൻസൽ',
    save_changes: 'സേവ് ചെയ്യുക',
    add_zikr_btn: 'ചേർക്കുക',
    spiritual_importance_title: 'ഇന്നത്തെ ദിവസത്തിന്റെ പ്രാധാന്യം 🌟',
    recommended_dhikr: 'ശുപാർശ ചെയ്യുന്ന ദിക്റുകൾ',
    start_reciting: 'ചൊല്ലാൻ തുടങ്ങുക',
    dismiss: 'മറയ്ക്കുക',
    how_to_install_title: 'ഇത്സാബീഹ് ആപ്പ് എങ്ങനെ ഇൻസ്റ്റാൾ ചെയ്യാം 📱',
    ios_install_intro: 'സഫാരി (Safari) ബ്രൗസറിൽ താഴെ പറയുന്ന കാര്യങ്ങൾ ചെയ്യുക:',
    ios_step_1: 'സഫാരിയുടെ താഴെയുള്ള ഷെയർ (Share) ബട്ടൺ അമർത്തുക (⎙).',
    ios_step_2: 'ലിസ്റ്റിൽ നിന്നും "Add to Home Screen" (+) എന്നത് തിരഞ്ഞെടുക്കുക.',
    ios_step_3: 'മുകളിൽ വലതുഭാഗത്തുള്ള "Add" ബട്ടൺ അമർത്തുക.',
    android_install_intro: 'ആൻഡ്രോയിഡ് അല്ലെങ്കിൽ ക്രോമിൽ ഇൻസ്റ്റാൾ ചെയ്യുന്നതിനായി:',
    android_step_1: 'ക്രോം ബ്രൗസറിന്റെ മുകളിൽ വലതുഭാഗത്തുള്ള മെനു (മൂന്ന് കുത്തുകൾ) അമർത്തുക.',
    android_step_2: '"Install app" അല്ലെങ്കിൽ "Add to Home screen" എന്നത് ക്ലിക്ക് ചെയ്യുക.',
    android_step_3: 'ഇൻസ്റ്റാൾ ചെയ്യുക എന്ന് കൺഫേം ചെയ്യുക.',
    close: 'അടയ്ക്കുക',
    language_setting_title: 'ആപ്പ് ഭാഷ'
  }
};

export function getIslamicEvent(hijriMonth: number, hijriDay: number, isFriday: boolean, lang: LangType): IslamicEvent | null {
  const isMl = lang === 'ml';

  // Dhu al-Hijjah
  if (hijriMonth === 12) {
    if (hijriDay === 9) {
      return {
        key: 'arafah',
        title: isMl ? 'അറഫാ ദിനം 🌟' : 'Day of Arafah 🌟',
        significance: isMl
          ? 'ഇന്ന് അറഫാ ദിനമാണ്, ഇസ്ലാമിക വർഷത്തിലെ ഏറ്റവും പവിത്രമായ ദിനം. ഇന്നത്തെ പ്രാർത്ഥനകൾ ഏറ്റവും ഉത്തമമാണ്, കൂടാതെ ഇന്നത്തെ നോമ്പ് കഴിഞ്ഞതും വരാനിരിക്കുന്നതുമായ വർഷത്തെ പാപങ്ങൾ പൊറുക്കാൻ കാരണമാകും.'
          : 'Today is the Day of Arafah, the greatest spiritual day of the Islamic year. Supplications on this day are the best, and fasting expiates the sins of the past and upcoming year.',
        recommendedZikrs: [
          { title: isMl ? 'അറഫയിലെ ഏറ്റവും മികച്ച പ്രാർത്ഥന' : 'Best Supplication of Arafah', arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', target: 100, unlimited: true, category: 'hajj-umrah', mode: 'counter' },
          { title: isMl ? 'പെരുന്നാൾ തക്ബീർ' : 'Eid Takbeerat', arabic: 'اللَّهُ أَكْبَرُ كَبِيرًا، وَالْحَمْدُ لِلَّهِ كَثِيرًا', target: 100, unlimited: true, category: 'hajj-umrah', mode: 'counter' }
        ]
      };
    }
    if (hijriDay === 10) {
      return {
        key: 'eid-adha',
        title: isMl ? 'ബലിപെരുന്നാൾ ആശംസകൾ 🎉' : 'Eid al-Adha Mubarak 🎉',
        significance: isMl
          ? 'ഇന്ന് ബലിപെരുന്നാൾ (ഈദുൽ അദ്ഹ). നന്ദിയോടും അല്ലാഹുവിനെക്കുറിച്ചുള്ള സമൃദ്ധമായ ഓർമ്മപ്പെടുത്തലുകളോടും കൂടി ഇന്ന് ആഘോഷിക്കുക.'
          : 'Today is Eid al-Adha, the Festival of Sacrifice. Celebrate today with gratitude and abundant remembrance of Allah.',
        recommendedZikrs: [
          { title: isMl ? 'പെരുന്നാൾ തക്ബീറുകൾ' : 'Eid Takbeerat', arabic: 'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، وَلِلَّهِ الْحَمْدُ', target: 100, unlimited: true, category: 'hajj-umrah', mode: 'counter' }
        ]
      };
    }
    if (hijriDay >= 11 && hijriDay <= 13) {
      return {
        key: 'tashreeq-' + hijriDay,
        title: isMl ? 'തശ്രീഖിന്റെ ദിനങ്ങൾ 🕌' : 'Days of Tashreeq 🕌',
        significance: isMl
          ? 'ഇവ തശ്രീഖിന്റെ ദിനങ്ങളാണ്, കഴിക്കാനും കുടിക്കാനും അല്ലാഹുവിനെ ഓർക്കാനുമുള്ള ദിവസങ്ങളാണെന്ന് നബി ﷺ പഠിപ്പിച്ചിരിക്കുന്നു.'
          : 'These are the Days of Tashreeq, described by the Prophet ﷺ as days of eating, drinking, and remembrance of Allah. Reciting Takbeer is highly recommended.',
        recommendedZikrs: [
          { title: isMl ? 'തക്ബീർ തശ്രീഖ്' : 'Takbeer Tashreeq', arabic: 'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، وَلِلَّهِ الْحَمْدُ', target: 100, unlimited: true, category: 'hajj-umrah', mode: 'counter' }
        ]
      };
    }
    if (hijriDay >= 1 && hijriDay <= 8) {
      return {
        key: 'dhul-hijjah-10',
        title: isMl ? 'ദുൽഹിജ്ജയിലെ ആദ്യ 10 ദിനങ്ങൾ 🌸' : 'Blessed 10 Days of Dhu al-Hijjah 🌸',
        significance: isMl
          ? 'ഇന്ന് ദുൽഹിജ്ജയിലെ ആദ്യത്തെ പത്തു ദിവസങ്ങളിൽ ഒന്നാണ്. അല്ലാഹുവിങ്കൽ ഏറ്റവും പ്രിയപ്പെട്ട ദിവസങ്ങളാണിവ. തക്ബീറുകളും തസ്ബീഹുകളും വർദ്ധിപ്പിക്കുക.'
          : 'Today is one of the first 10 days of Dhu al-Hijjah. These are the most beloved days of the year to Allah. Increase in Tahmeed, Tahleel, and Tasbeeh is recommended.',
        recommendedZikrs: [
          { title: isMl ? 'തസ്ബീഹും തഹ്മീദും' : 'Tasbeeh & Tahmeed', arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ', target: 100, unlimited: true, category: 'hajj-umrah', mode: 'counter' },
          { title: isMl ? 'ദുൽഹിജ്ജ തക്ബീർ' : 'Dhu al-Hijjah Takbeer', arabic: 'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، وَلِلَّهِ الْحَمْدُ', target: 100, unlimited: true, category: 'hajj-umrah', mode: 'counter' }
        ]
      };
    }
  }

  // Ramadan
  if (hijriMonth === 9) {
    const isOddNight = [21, 23, 25, 27, 29].includes(hijriDay);
    if (isOddNight) {
      return {
        key: 'laylat-qadr-' + hijriDay,
        title: isMl ? 'ലൈലത്തുൽ ഖദ്ർ രാവ് ' + hijriDay + ' ✨' : 'Possible Laylat al-Qadr (Night ' + hijriDay + ') ✨',
        significance: isMl
          ? 'ഇന്ന് റമദാനിലെ ' + hijriDay + '-ാം രാവാണ്, അവസാന പത്തിലെ ഒറ്റപ്പെട്ട രാത്രികളിൽ ഒന്ന്. ആയിരം മാസങ്ങളേക്കാൾ പുണ്യമേറിയ ഈ രാവിൽ പ്രാർത്ഥനകളിൽ മുഴുകുക.'
          : 'Tonight is the ' + hijriDay + 'th night of Ramadan, which is one of the odd nights of the last ten days. Worship and supplication tonight are better than a thousand months.',
        recommendedZikrs: [
          { title: isMl ? 'ലൈലത്തുൽ ഖദ്റിന്റെ ദുആ' : 'Dua of Laylat al-Qadr', arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', target: 100, unlimited: true, category: 'laylatul-qadr', mode: 'counter' },
          { title: isMl ? 'ഇസ്തിഗ്ഫാർ' : 'Istighfar (Seeking Forgiveness)', arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ', target: 100, unlimited: true, category: 'laylatul-qadr', mode: 'counter' }
        ]
      };
    }
    return {
      key: 'ramadan-day',
      title: isMl ? 'റമദാൻ മുബാറക് 🌙' : 'Ramadan Mubarak 🌙',
      significance: isMl
        ? 'ഇന്ന് വിശുദ്ധ റമദാൻ മാസമാണ്. സ്വർഗ്ഗവാതിലുകൾ തുറക്കപ്പെടുകയും നന്മകൾക്ക് പലമടങ്ങ് പ്രതിഫലം ലഭിക്കുകയും ചെയ്യുന്ന അനുഗൃഹീത മാസം.'
        : 'Today is in the holy month of Ramadan. Gates of Heaven are opened, gates of Hell are closed, and rewards for every good deed are multiplied.',
      recommendedZikrs: [
        { title: isMl ? 'റമദാൻ പ്രാർത്ഥന' : 'Ramadan Supplication', arabic: 'أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ، أَسْتَغْفِرُ اللَّهَ، أَسْأَلُكَ الْجَنَّةَ وَأَعُوذُ بِكَ مِنَ النَّارِ', target: 100, unlimited: true, category: 'ramadan', mode: 'counter' },
        { title: isMl ? 'നബി ﷺ യുടെ മേൽ സ്വലാത്ത്' : 'Salawat upon the Prophet', arabic: 'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ', target: 100, unlimited: true, category: 'swalath', mode: 'counter' }
      ]
    };
  }

  // Muharram (Ashura)
  if (hijriMonth === 1) {
    if (hijriDay === 10) {
      return {
        key: 'ashura',
        title: isMl ? 'ആശൂറാ ദിനം (മുഹറം 10) 🕌' : 'Day of Ashura (10th Muharram) 🕌',
        significance: isMl
          ? 'ഇന്ന് ആശൂറാ ദിനമാണ്. മൂസാ നബിയെയും ഇസ്രായേൽ ജനതയെയും ഫറോവയിൽ നിന്നും അല്ലാഹു രക്ഷിച്ച ദിനം. നോമ്പ് നോൽക്കുന്നത് കഴിഞ്ഞ ഒരു വർഷത്തെ പാപങ്ങൾ പൊറുക്കാൻ കാരണമാകും.'
          : 'Today is the Day of Ashura, when Allah miraculously saved Prophet Musa (Moses) and the Children of Israel from Pharaoh. Fasting today expiates the sins of the previous year.',
        recommendedZikrs: [
          { title: isMl ? 'ഇസ്തിഗ്ഫാറും തസ്ബീഹും' : 'Istighfar & Tasbeeh', arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ، سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', target: 100, unlimited: true, category: 'daily', mode: 'counter' }
        ]
      };
    }
    if (hijriDay === 1) {
      return {
        key: 'hijri-new-year',
        title: isMl ? 'ഹിജ്റ പുതുവർഷം (മുഹറം 1) 🌟' : 'Islamic New Year (1st Muharram) 🌟',
        significance: isMl
          ? 'ഇന്ന് ഹിജ്റ പുതുവർഷാരംഭം (മുഹറം 1). പുതിയ ആത്മീയ യാത്രയ്ക്കായി പ്രാർത്ഥിക്കുകയും ആത്മപരിശോധന നടത്തുകയും ചെയ്യുക.'
          : 'Today marks the start of the new Islamic Hijri Year (Al-Hijra). Reflect on your spiritual journey and seek renewal and forgiveness.',
        recommendedZikrs: [
          { title: isMl ? 'തൗബയും ഇസ്തിഗ്ഫാറും' : 'Istighfar (Renewal)', arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ', target: 100, unlimited: true, category: 'daily', mode: 'counter' }
        ]
      };
    }
  }

  // Rabi' al-awwal (Mawlid)
  if (hijriMonth === 3 && hijriDay === 12) {
    return {
      key: 'mawlid',
      title: isMl ? 'മീലാദുന്നബി ﷺ 🌸' : 'Mawlid al-Nabi ﷺ 🌸',
      significance: isMl
        ? 'ഇന്ന് ലോകാനുഗ്രഹിയായ തിരുനബി ﷺ യുടെ തിരുപ്പിറവി ദിനമാണ്. അവിടുത്തെ മേൽ കൂടുതൽ സ്വലാത്തുകൾ ചൊല്ലി സ്നേഹം പ്രകടിപ്പിക്കുക.'
        : 'Today is the birth anniversary of our beloved Prophet Muhammad ﷺ, who was sent as a mercy to the worlds. Send abundant blessings and salutations upon him today.',
      recommendedZikrs: [
        { title: isMl ? 'സ്വലാത്ത് ജമല്' : 'Salawat (Send Blessings)', arabic: 'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِ سَيِّدِنَا مُحَمَّدٍ', target: 100, unlimited: true, category: 'swalath', mode: 'counter' }
      ]
    };
  }

  // Rajab (Isra' & Mi'raj)
  if (hijriMonth === 7 && hijriDay === 27) {
    return {
      key: 'isra-miraj',
      title: isMl ? 'ഇസ്റാഅ് മിഅ്റാജ് 🌌' : 'Isra\\\' and Mi\\\'raj 🌌',
      significance: isMl
        ? 'ഇന്ന് ഇസ്റാഅ് മിഅ്റാജ് സ്മരണാ ദിനം. നബി ﷺ ആകാശലോകങ്ങളിലേക്ക് യാത്ര ചെയ്യുകയും അഞ്ച് നേരത്തെ നമസ്കാരം നിർബന്ധമാക്കപ്പെടുകയും ചെയ്ത ചരിത്ര സംഭവം.'
        : 'Today marks the night of the miraculous Night Journey and Heavenly Ascension (Isra\\\' & Mi\\\'raj) of Prophet Muhammad ﷺ, when the five daily prayers were ordained.',
      recommendedZikrs: [
        { title: isMl ? 'തസ്ബീഹും തഹ്മീദും' : 'Tasbeeh & Tahmeed', arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ', target: 100, unlimited: true, category: 'daily', mode: 'counter' }
      ]
    };
  }

  // Sha'ban (Mid-Sha'ban)
  if (hijriMonth === 8 && hijriDay === 15) {
    return {
      key: 'mid-shaban',
      title: isMl ? 'ബറാഅത്ത് രാവ് ✨' : 'Mid-Sha\\\'ban (Shab-e-Barat) ✨',
      significance: isMl
        ? 'ഇന്ന് ബറാഅത്ത് രാവ്. അല്ലാഹു കാരുണ്യത്തോടെ സൃഷ്ടികളിലേക്ക് നോക്കുകയും പാപമോചനം അർത്ഥിക്കുന്നവർക്ക് അത് നൽകുകയും ചെയ്യുന്ന അനുഗൃഹീത രാത്രി.'
        : 'Today is Mid-Sha\\\'ban, a blessed night when Allah pardons and forgives those who seek His mercy, and our yearly deeds are raised to Him.',
      recommendedZikrs: [
        { title: isMl ? 'ബറാഅത്തിലെ ഇസ്തിഗ്ഫാർ' : 'Dua & Istighfar', arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ', target: 100, unlimited: true, category: 'dua', mode: 'counter' }
      ]
    };
  }

  // Shawwal (Eid al-Fitr)
  if (hijriMonth === 10 && hijriDay === 1) {
    return {
      key: 'eid-fitr',
      title: isMl ? 'ചെറിയ പെരുന്നാൾ ആശംസകൾ 🎉' : 'Eid al-Fitr Mubarak 🎉',
      significance: isMl
        ? 'ഇന്ന് ഈദുൽ ഫിത്ർ (ചെറിയ പെരുന്നാൾ). ഒരു മാസത്തെ വ്രതം വിജയകരമായി പൂർത്തിയാക്കിയതിന്റെ നന്ദിസൂചകമായി അല്ലാഹുവെ സ്തുതിച്ചുകൊണ്ട് ഈ ദിനം ആഘോഷിക്കുക.'
        : 'Today is Eid al-Fitr, the celebration marking the end of the holy month of Ramadan. Celebrate today with joy, family, and remembrance of Allah.',
      recommendedZikrs: [
        { title: isMl ? 'പെരുന്നാൾ തക്ബീർ' : 'Takbeer of Eid', arabic: 'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ وَلِلَّهِ الْحَمْدُ', target: 100, unlimited: true, category: 'custom', mode: 'counter' }
      ]
    };
  }

  // Blessed Friday
  if (isFriday) {
    return {
      key: 'friday',
      title: isMl ? 'വിശുദ്ധ വെള്ളി (ജുമുഅ) 🕌' : 'Blessed Friday (Jummah) 🕌',
      significance: isMl
        ? 'ഇന്ന് അനുഗൃഹീതമായ ജുമുഅ ദിനം. ആഴ്ചയിലെ ഏറ്റവും പ്രധാനപ്പെട്ട ദിവസം. തിരുനബി ﷺ യുടെ മേൽ കൂടുതൽ സ്വലാത്തുകൾ ചൊല്ലാൻ ഈ ദിവസം വിനിയോഗിക്കുക.'
        : 'Today is Friday (Jummah), the most blessed day of the week. The Prophet ﷺ taught that sending abundant blessings upon him today is highly recommended and presented to him.',
      recommendedZikrs: [
        { title: isMl ? 'വെള്ളിയാഴ്ചയിലെ സ്വലാത്ത്' : 'Salawat upon the Prophet ﷺ', arabic: 'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِ سَيِّദِنَا مُحَمَّدٍ', target: 100, unlimited: true, category: 'friday', mode: 'counter' }
      ]
    };
  }

  return null;
}
