const booksEl = document.getElementById("books");
let activeUtterance = null;
let currentCatalogBooks = [];
const GLOBAL_LANGUAGE_KEY = "voice_store_language";
const AUTO_START_VOICE_KEY = "voice_store_auto_start_voice";
const CART_STORAGE_KEY = "voice_store_cart";
const CART_SELECTION_KEY = "voice_store_cart_selection";
const LAST_ADDED_BOOK_KEY = "voice_store_last_added_book_id";
const SUPPORTED_UI_LANGUAGES = ["en", "hi"];

function queueVoiceAutoStart(buttonId) {
  if (!buttonId) return;
  sessionStorage.setItem(AUTO_START_VOICE_KEY, buttonId);
}

function consumeVoiceAutoStart(buttonId) {
  if (!buttonId) return false;
  const queuedButtonId = sessionStorage.getItem(AUTO_START_VOICE_KEY);
  if (queuedButtonId !== buttonId) return false;
  sessionStorage.removeItem(AUTO_START_VOICE_KEY);
  return true;
}

function triggerQueuedVoiceFlow(buttonId, delay = 900) {
  if (!consumeVoiceAutoStart(buttonId)) return;
  window.addEventListener("load", () => {
    setTimeout(() => {
      document.getElementById(buttonId)?.click();
    }, delay);
  });
}

function getCartItems() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const items = raw ? JSON.parse(raw) : [];
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

function saveCartItems(items) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
}

function addBookToCart(book) {
  const items = getCartItems();
  const existingItem = items.find((item) => Number(item.id) === Number(book.id));
  if (existingItem) {
    existingItem.quantity = (existingItem.quantity || 1) + 1;
  } else {
    items.push({ ...book, quantity: 1 });
  }
  saveCartItems(items);
  return items;
}

function removeBookFromCart(bookId) {
  const nextItems = getCartItems().filter((item) => Number(item.id) !== Number(bookId));
  saveCartItems(nextItems);
  return nextItems;
}

function clearCart() {
  saveCartItems([]);
  localStorage.removeItem(CART_SELECTION_KEY);
}

function setSelectedCartBook(bookId) {
  localStorage.setItem(CART_SELECTION_KEY, String(bookId));
}

function getSelectedCartBookId() {
  return localStorage.getItem(CART_SELECTION_KEY);
}

function findCartBook(bookId) {
  return getCartItems().find((item) => String(item.id) === String(bookId)) || null;
}

function cardHtml(book) {
  return `<article class="card"><strong>${book.title}</strong><br/>Author: ${book.author}<br/>Lang: ${book.language} | Category: ${book.category}<br/>Buy: Rs ${book.price_buy} | Rent: Rs ${book.price_rent} | Stock: ${book.stock_count} | ID: ${book.id}<div class="card-actions"><button class="btn primary add-to-cart-btn" type="button" data-book-id="${book.id}" aria-label="Add ${book.title} to cart">Add to Cart</button><a class="btn ghost" href="/cart">View Cart</a></div></article>`;
}

function getLoggedInUserId() {
  try {
    const raw = localStorage.getItem("logged_in_user");
    if (!raw) return 1;
    const user = JSON.parse(raw);
    return Number(user.id) || 1;
  } catch {
    return 1;
  }
}

function getLoggedInUser() {
  try {
    const raw = localStorage.getItem("logged_in_user");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setupLogoutLinks() {
  const logoutLinks = document.querySelectorAll(".logout-link");
  const navLists = document.querySelectorAll(".nav-links");
  const loggedInUser = getLoggedInUser();

  navLists.forEach((navList) => {
    const text = getPageText(getGlobalLanguage());
    let notificationsItem = navList.querySelector(".notifications-nav-item");
    if (!notificationsItem) {
      notificationsItem = navList.querySelector('a[href="/notifications"]')?.closest("li") || null;
      if (notificationsItem) notificationsItem.classList.add("notifications-nav-item");
    }
    if (!notificationsItem) {
      notificationsItem = document.createElement("li");
      notificationsItem.className = "nav-item notifications-nav-item";
      const notificationsLink = document.createElement("a");
      notificationsLink.className = "nav-link";
      notificationsLink.href = "/notifications";
      notificationsItem.appendChild(notificationsLink);
      navList.appendChild(notificationsItem);
    }
    const notificationsLink = notificationsItem.querySelector('a[href="/notifications"]');
    if (notificationsLink) {
      notificationsLink.textContent = text.nav_notifications || "Notifications";
      notificationsLink.classList.toggle("active", window.location.pathname === "/notifications");
      if (window.location.pathname === "/notifications") notificationsLink.setAttribute("aria-current", "page");
      else notificationsLink.removeAttribute("aria-current");
    }

    const existingLanguageItem = navList.querySelector(".global-language-item");
    if (existingLanguageItem) existingLanguageItem.remove();

    const languageItem = document.createElement("li");
    languageItem.className = "nav-item global-language-item";
    const languageSelect = document.createElement("select");
    languageSelect.className = "global-language-select";
    languageSelect.setAttribute("aria-label", "Voice language");
    [
      ["en", "English"],
      ["hi", "Hindi"],
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      languageSelect.appendChild(option);
    });
    languageSelect.value = getGlobalLanguage();
    languageSelect.addEventListener("change", () => {
      setGlobalLanguage(languageSelect.value || "en");
      applyPageLanguage(getGlobalLanguage());
    });
    languageItem.appendChild(languageSelect);
    navList.appendChild(languageItem);

    const existingBadge = navList.querySelector(".user-status-item");
    if (existingBadge) {
      existingBadge.remove();
    }

    const statusItem = document.createElement("li");
    statusItem.className = "nav-item user-status-item";

    const statusLabel = document.createElement("span");
    statusLabel.className = "user-status-label";
    statusLabel.textContent = loggedInUser
      ? text.logged_in.replace("{name}", loggedInUser.name).replace("{id}", loggedInUser.id)
      : text.logged_guest;

    statusItem.appendChild(statusLabel);
    navList.appendChild(statusItem);
  });

  if (!logoutLinks.length) return;

  logoutLinks.forEach((link) => {
    link.textContent = loggedInUser ? `Logout ${loggedInUser.name}` : "Logout";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const logoutName = loggedInUser?.name || "current user";
      localStorage.removeItem("logged_in_user");
      window.location.href = `/?logout=${encodeURIComponent(logoutName)}`;
    });
  });
}

function setResult(id, message, ok = true) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `result ${ok ? "ok" : "err"}`;
  el.textContent = message;
}

function getGlobalLanguage() {
  const savedLanguage = localStorage.getItem(GLOBAL_LANGUAGE_KEY);
  return SUPPORTED_UI_LANGUAGES.includes(savedLanguage) ? savedLanguage : "en";
}

function setGlobalLanguage(language = "en") {
  const nextLanguage = SUPPORTED_UI_LANGUAGES.includes(language) ? language : "en";
  localStorage.setItem(GLOBAL_LANGUAGE_KEY, nextLanguage);
  document.documentElement.lang = nextLanguage;
}

function setText(selector, text) {
  const el = document.querySelector(selector);
  if (el && text) el.textContent = text;
}

function setPlaceholder(selector, text) {
  const el = document.querySelector(selector);
  if (el && text) el.setAttribute("placeholder", text);
}

function getPageText(language = getGlobalLanguage()) {
  const text = {
    en: {
      brand: "Voice Book Store",
      nav_home: "Home",
      nav_register: "Register",
      nav_login: "Login",
      nav_logout: "Logout",
      nav_catalog: "Catalog",
      nav_cart: "Cart",
      nav_add_book: "Add Book",
      nav_buy_rent: "Buy/Rent",
      nav_sell: "Sell",
      nav_notifications: "Notifications",
      logged_guest: "Logged in: Guest",
      logged_in: "Logged in: {name} (ID: {id})",
      logout_user: "Logout {name}",
      home_title: "Voice-Enabled Book Store",
      home_copy: "Browse, buy, rent, and sell books from one simple interface with a cleaner full-screen landing page and easy navigation.",
      home_pill: "Voice Commerce Platform",
      highlights: "Platform Highlights",
      highlight_title: "All core actions in one flow",
      highlight_copy: "Register users, sign in, explore books, and complete buy or rent actions without jumping through a cluttered homepage.",
      showcase_catalog_title: "కాటలాగ్",
      showcase_catalog_copy: "వర్గాల ద్వారా పుస్తకాలను త్వరగా కనుగొనండి.",
      showcase_buy_title: "కొనండి లేదా అద్దెకు తీసుకోండి",
      showcase_buy_copy: "లావాదేవీల కోసం ప్రత్యేక పేజీలను ఉపయోగించండి.",
      showcase_sell_title: "పుస్తకాలు అమ్మండి",
      showcase_sell_copy: "అమ్మే పేజీ ద్వారా స్టాక్‌ను తిరిగి పెంచండి.",
      showcase_catalog_title: "Catalog",
      showcase_catalog_copy: "Browse titles by category and discover available books quickly.",
      showcase_buy_title: "Buy or Rent",
      showcase_buy_copy: "Use dedicated screens for smooth transactions and cleaner steps.",
      showcase_sell_title: "Sell Books",
      showcase_sell_copy: "Add stock back into the system from the selling page when needed.",
      speak_selected: "Speak In Selected Language",
      home_voice_button: "Start Voice Navigation",
      home_voice_ready: "Press the voice button and say a page name.",
      get_started: "Get Started",
      browse_catalog: "Browse Catalog",
      register_title: "Register",
      register_copy_1: "Create a new user to use the bookstore features.",
      register_copy_2: "Enter your name first. Then enter your email.",
      speak_instructions: "Speak Instructions",
      start_voice_register: "Start Voice Register",
      name_placeholder: "Name",
      email_placeholder: "Email",
      registered_email_placeholder: "Registered email",
      create_account: "Create Account",
      login_title: "Login",
      login_copy: "Use your registered email to sign in. This page uses the existing users list as a simple login check.",
      start_voice_login: "Start Voice Login",
      login_button: "Login",
      add_title: "Add Book",
      add_copy: "Create a new book entry and save it directly into the catalog database.",
      new_catalog_item: "New Catalog Item",
      new_catalog_copy: "Fill in the details below. After saving, the book will be available from the catalog page.",
      delete_book_title: "Delete a Book",
      delete_book_copy: "Enter the book ID to remove it from the catalog.",
      start_voice_add: "Start Voice Add Book",
      start_voice_delete: "Start Voice Delete",
      book_title_placeholder: "Book title",
      author_placeholder: "Author",
      language_placeholder: "Language",
      select_category: "Select category",
      academic: "Academic",
      comics: "Comics",
      novels: "Novels",
      general: "General",
      buy_price_placeholder: "Buy price",
      rent_price_placeholder: "Rent price",
      stock_placeholder: "Stock count",
      add_book_button: "Add Book",
      delete_book_button: "Delete Book",
      buy_title: "Buy or Rent",
      buy_copy: "Enter your user ID and a book ID to complete a purchase or rental.",
      start_voice_buy: "Start Voice Buy/Rent",
      user_id_placeholder: "User ID",
      book_id_placeholder: "Book ID",
      buy_option: "Buy",
      rent_option: "Rent",
      submit: "Submit",
      sell_title: "Sell Book",
      sell_copy: "Use this page to sell a book and increase available stock.",
      start_voice_sell: "Start Voice Sell",
      sell_button: "Sell Book",
      catalog_title: "Catalog",
      catalog_copy: "Search and browse the available books.",
      cart_title: "Cart",
      cart_copy: "Review the books you added before continuing to buy or rent.",
      cart_empty: "Your cart is empty. Add a book from the catalog first.",
      add_to_cart: "Add to Cart",
      added_to_cart: "Added to cart. Redirecting to cart page...",
      continue_shopping: "Continue Shopping",
      clear_cart: "Clear Cart",
      proceed_to_buy_rent: "Proceed to Buy/Rent",
      remove_from_cart: "Remove",
      cart_qty: "Qty",
      cart_total: "Total",
      notifications_title: "Notifications",
      notifications_copy: "View your notification history and generate recommendations based on user activity and new arrivals.",
      load_notifications: "Load Notifications",
      generate_notifications: "Generate Smart Notifications",
      notifications_empty: "No notifications yet. Generate one to get started.",
      voice_search_title: "Voice Search",
      voice_search_copy: "Speak a book name or say something like \"find operating systems\" or \"recommend a calm book\".",
      voice_output: "Voice Output",
      search_placeholder: "Search by title or author",
      all_categories: "All Categories",
      start_voice_search: "Start Voice Search",
      search: "Search",
    },
    te: {
      brand: "వాయిస్ పుస్తక దుకాణం",
      nav_home: "హోమ్",
      nav_register: "నమోదు",
      nav_login: "లాగిన్",
      nav_logout: "లాగౌట్",
      nav_catalog: "కాటలాగ్",
      nav_add_book: "పుస్తకం జోడించండి",
      nav_buy_rent: "కొను/అద్దె",
      nav_sell: "అమ్మండి",
      logged_guest: "లాగిన్: గెస్ట్",
      logged_in: "లాగిన్: {name} (ID: {id})",
      logout_user: "{name} లాగౌట్",
      home_title: "వాయిస్ ఆధారిత పుస్తక దుకాణం",
      home_copy: "ఒకే చోట పుస్తకాలు చూడండి, కొనండి, అద్దెకు తీసుకోండి, అమ్మండి.",
      speak_selected: "ఎంచుకున్న భాషలో మాట్లాడండి",
      get_started: "ప్రారంభించండి",
      browse_catalog: "కాటలాగ్ చూడండి",
      register_title: "నమోదు",
      register_copy_1: "బుక్ స్టోర్ ఉపయోగించడానికి కొత్త యూజర్‌ను సృష్టించండి.",
      register_copy_2: "ముందుగా మీ పేరు ఇవ్వండి. తర్వాత మీ email ఇవ్వండి.",
      speak_instructions: "సూచనలు వినండి",
      start_voice_register: "వాయిస్ నమోదు ప్రారంభించండి",
      name_placeholder: "పేరు",
      email_placeholder: "Email",
      create_account: "Account సృష్టించండి",
      login_title: "లాగిన్",
      login_copy: "కొనసాగడానికి మీ నమోదు చేసిన email ఇవ్వండి.",
      start_voice_login: "వాయిస్ లాగిన్ ప్రారంభించండి",
      login_button: "లాగిన్",
      add_title: "పుస్తకం జోడించండి",
      add_copy: "కొత్త పుస్తక వివరాలను సృష్టించి కాటలాగ్ డేటాబేస్‌లో సేవ్ చేయండి.",
      new_catalog_item: "కొత్త కాటలాగ్ పుస్తకం",
      new_catalog_copy: "క్రింద వివరాలు నింపండి. సేవ్ చేసిన తర్వాత పుస్తకం కాటలాగ్‌లో అందుబాటులో ఉంటుంది.",
      delete_book_title: "పుస్తకం తొలగించండి",
      delete_book_copy: "కాటలాగ్ నుండి తొలగించడానికి book ID ఇవ్వండి.",
      start_voice_add: "వాయిస్ ద్వారా పుస్తకం జోడించండి",
      start_voice_delete: "వాయిస్ ద్వారా తొలగించండి",
      book_title_placeholder: "పుస్తక శీర్షిక",
      author_placeholder: "రచయిత",
      language_placeholder: "భాష",
      select_category: "వర్గం ఎంచుకోండి",
      academic: "అకడమిక్",
      comics: "కామిక్స్",
      novels: "నవలలు",
      general: "జనరల్",
      buy_price_placeholder: "కొనుగోలు ధర",
      rent_price_placeholder: "అద్దె ధర",
      stock_placeholder: "స్టాక్ సంఖ్య",
      add_book_button: "పుస్తకం జోడించండి",
      delete_book_button: "పుస్తకం తొలగించండి",
      buy_title: "కొనండి లేదా అద్దెకు తీసుకోండి",
      buy_copy: "కొనుగోలు లేదా అద్దె పూర్తి చేయడానికి user ID మరియు book ID ఇవ్వండి.",
      start_voice_buy: "వాయిస్ Buy/Rent ప్రారంభించండి",
      user_id_placeholder: "యూజర్ ID",
      book_id_placeholder: "బుక్ ID",
      buy_option: "కొనండి",
      rent_option: "అద్దె",
      submit: "సమర్పించండి",
      sell_title: "అమ్మండి",
      sell_copy: "పుస్తకం అమ్మి అందుబాటులో ఉన్న స్టాక్‌ను పెంచడానికి ఈ పేజీ ఉపయోగించండి.",
      start_voice_sell: "వాయిస్ Sell ప్రారంభించండి",
      sell_button: "పుస్తకం అమ్మండి",
      catalog_title: "కాటలాగ్",
      catalog_copy: "లభ్యమైన పుస్తకాలను వెతకండి మరియు చూడండి.",
      voice_search_title: "వాయిస్ సెర్చ్",
      voice_search_copy: "పుస్తక పేరు చెప్పండి లేదా recommendation request చెప్పండి.",
      voice_output: "వాయిస్ అవుట్‌పుట్",
      search_placeholder: "శీర్షిక లేదా రచయిత ద్వారా వెతకండి",
      all_categories: "అన్ని వర్గాలు",
      start_voice_search: "వాయిస్ సెర్చ్ ప్రారంభించండి",
      search: "వెతకండి",
    },
    hi: {
      brand: "वॉइस बुक स्टोर",
      nav_home: "होम",
      nav_register: "रजिस्टर",
      nav_login: "लॉगिन",
      nav_logout: "लॉगआउट",
      nav_catalog: "कैटलॉग",
      nav_add_book: "किताब जोड़ें",
      nav_buy_rent: "खरीद/किराया",
      nav_sell: "बेचें",
      nav_notifications: "नोटिफिकेशन",
      logged_guest: "लॉगिन: Guest",
      logged_in: "लॉगिन: {name} (ID: {id})",
      logout_user: "{name} लॉगआउट",
      home_title: "वॉइस-सक्षम बुक स्टोर",
      home_copy: "एक ही जगह से किताबें देखें, खरीदें, किराए पर लें और बेचें.",
      speak_selected: "चुनी हुई भाषा में बोलें",
      get_started: "शुरू करें",
      browse_catalog: "कैटलॉग देखें",
      register_title: "रजिस्टर",
      register_copy_1: "बुक स्टोर इस्तेमाल करने के लिए नया यूजर बनाएं.",
      register_copy_2: "पहले अपना नाम डालें. फिर email डालें.",
      speak_instructions: "निर्देश सुनें",
      start_voice_register: "वॉइस रजिस्टर शुरू करें",
      name_placeholder: "नाम",
      email_placeholder: "Email",
      create_account: "Account बनाएं",
      login_title: "लॉगिन",
      login_copy: "जारी रखने के लिए registered email डालें.",
      start_voice_login: "वॉइस लॉगिन शुरू करें",
      login_button: "लॉगिन",
      add_title: "किताब जोड़ें",
      start_voice_add: "वॉइस से किताब जोड़ें",
      start_voice_delete: "वॉइस से delete करें",
      buy_title: "खरीदें या किराए पर लें",
      buy_copy: "खरीद या किराए के लिए user ID और book ID डालें.",
      start_voice_buy: "वॉइस Buy/Rent शुरू करें",
      submit: "Submit",
      sell_title: "बेचें",
      start_voice_sell: "वॉइस Sell शुरू करें",
      sell_button: "किताब बेचें",
      notifications_title: "नोटिफिकेशन",
      notifications_copy: "यूज़र इतिहास और नई किताबों के आधार पर नोटिफिकेशन देखें और बनाएं।",
      load_notifications: "नोटिफिकेशन लोड करें",
      generate_notifications: "स्मार्ट नोटिफिकेशन बनाएं",
      notifications_empty: "अभी कोई नोटिफिकेशन नहीं है। शुरू करने के लिए बनाएं।",
      catalog_title: "कैटलॉग",
      catalog_copy: "उपलब्ध किताबें खोजें और देखें.",
      start_voice_search: "वॉइस search शुरू करें",
      search: "Search",
    },
  };
  text.ta = {
    ...text.en,
    home_title: "குரல் இயக்கும் புத்தகக் கடை",
    home_copy: "ஒரே இடத்தில் புத்தகங்களை பார்க்கவும், வாங்கவும், வாடகைக்கு எடுக்கவும், விற்கவும்.",
    speak_selected: "தேர்ந்த மொழியில் பேசு",
    register_title: "பதிவு",
    login_title: "உள்நுழைவு",
    add_title: "புத்தகம் சேர்க்க",
    buy_title: "வாங்க அல்லது வாடகைக்கு",
    sell_title: "விற்க",
    catalog_title: "பட்டியல்",
    start_voice_register: "குரல் பதிவு தொடங்கு",
    start_voice_login: "குரல் உள்நுழைவு தொடங்கு",
    start_voice_search: "குரல் தேடல் தொடங்கு",
  };
  text.kn = {
    ...text.en,
    home_title: "ಧ್ವನಿ ಸಕ್ರಿಯ ಪುಸ್ತಕ ಮಳಿಗೆ",
    home_copy: "ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ಪುಸ್ತಕಗಳನ್ನು ನೋಡಿ, ಖರೀದಿಸಿ, ಬಾಡಿಗೆಗೆ ತೆಗೆದುಕೊಳ್ಳಿ ಮತ್ತು ಮಾರಾಟ ಮಾಡಿ.",
    speak_selected: "ಆಯ್ದ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ",
    register_title: "ನೋಂದಣಿ",
    login_title: "ಲಾಗಿನ್",
    add_title: "ಪುಸ್ತಕ ಸೇರಿಸಿ",
    buy_title: "ಖರೀದಿ ಅಥವಾ ಬಾಡಿಗೆ",
    sell_title: "ಮಾರಾಟ",
    catalog_title: "ಕ್ಯಾಟಲಾಗ್",
    start_voice_register: "ಧ್ವನಿ ನೋಂದಣಿ ಆರಂಭಿಸಿ",
    start_voice_login: "ಧ್ವನಿ ಲಾಗಿನ್ ಆರಂಭಿಸಿ",
    start_voice_search: "ಧ್ವನಿ ಹುಡುಕಾಟ ಆರಂಭಿಸಿ",
  };
  text.ml = {
    ...text.en,
    home_title: "ശബ്ദം ഉപയോഗിക്കുന്ന പുസ്തകശാല",
    home_copy: "ഒരിടത്ത് പുസ്തകങ്ങൾ കാണുക, വാങ്ങുക, വാടകയ്ക്ക് എടുക്കുക, വിൽക്കുക.",
    speak_selected: "തിരഞ്ഞെടുത്ത ഭാഷയിൽ പറയുക",
    register_title: "രജിസ്റ്റർ",
    login_title: "ലോഗിൻ",
    add_title: "പുസ്തകം ചേർക്കുക",
    buy_title: "വാങ്ങുക അല്ലെങ്കിൽ വാടകയ്ക്ക് എടുക്കുക",
    sell_title: "വിൽക്കുക",
    catalog_title: "കാറ്റലോഗ്",
    start_voice_register: "വോയ്സ് രജിസ്റ്റർ ആരംഭിക്കുക",
    start_voice_login: "വോയ്സ് ലോഗിൻ ആരംഭിക്കുക",
    start_voice_search: "വോയ്സ് തിരയൽ ആരംഭിക്കുക",
  };
  Object.assign(text.hi, {
    add_copy: "नई किताब की जानकारी बनाकर catalog database में save करें.",
    new_catalog_item: "नई catalog किताब",
    new_catalog_copy: "नीचे details भरें. Save करने के बाद किताब catalog page में उपलब्ध होगी.",
    delete_book_title: "किताब delete करें",
    delete_book_copy: "Catalog से हटाने के लिए book ID डालें.",
    registered_email_placeholder: "Registered email",
    book_title_placeholder: "किताब का नाम",
    author_placeholder: "लेखक",
    language_placeholder: "भाषा",
    select_category: "Category चुनें",
    academic: "Academic",
    comics: "Comics",
    novels: "Novels",
    general: "General",
    buy_price_placeholder: "Buy price",
    rent_price_placeholder: "Rent price",
    stock_placeholder: "Stock count",
    add_book_button: "किताब जोड़ें",
    delete_book_button: "किताब delete करें",
    user_id_placeholder: "User ID",
    book_id_placeholder: "Book ID",
    buy_option: "Buy",
    rent_option: "Rent",
    sell_copy: "किताब बेचकर available stock बढ़ाने के लिए यह page इस्तेमाल करें.",
    voice_search_title: "Voice Search",
    voice_search_copy: "किताब का नाम बोलें या recommendation request बोलें.",
    voice_output: "Voice Output",
    search_placeholder: "Title या author से search करें",
    all_categories: "All Categories",
    showcase_catalog_title: "कैटलॉग",
    showcase_catalog_copy: "Category के हिसाब से किताबें जल्दी खोजें.",
    showcase_buy_title: "खरीदें या किराए पर लें",
    showcase_buy_copy: "लेन-देन के लिए अलग pages इस्तेमाल करें.",
    showcase_sell_title: "किताबें बेचें",
    showcase_sell_copy: "Sell page से stock वापस बढ़ाएं.",
  });
  Object.assign(text.ta, {
    nav_home: "முகப்பு",
    nav_register: "பதிவு",
    nav_login: "உள்நுழைவு",
    nav_logout: "வெளியேறு",
    nav_catalog: "பட்டியல்",
    nav_add_book: "புத்தகம் சேர்க்க",
    nav_buy_rent: "வாங்க/வாடகை",
    nav_sell: "விற்க",
    logged_guest: "உள்நுழைவு: Guest",
    logged_in: "உள்நுழைவு: {name} (ID: {id})",
    logout_user: "{name} வெளியேறு",
    get_started: "தொடங்கு",
    browse_catalog: "பட்டியல் பார்க்க",
    register_copy_1: "புத்தகக் கடையை பயன்படுத்த புதிய பயனர் உருவாக்கவும்.",
    register_copy_2: "முதலில் உங்கள் பெயரை உள்ளிடவும். பிறகு email உள்ளிடவும்.",
    speak_instructions: "வழிமுறைகள் கேள்",
    name_placeholder: "பெயர்",
    email_placeholder: "Email",
    registered_email_placeholder: "பதிவு செய்த email",
    create_account: "Account உருவாக்கு",
    login_copy: "தொடர பதிவு செய்த email-ஐ உள்ளிடவும்.",
    login_button: "உள்நுழை",
    add_copy: "புதிய புத்தக விவரத்தை catalog database-ல் save செய்யவும்.",
    new_catalog_item: "புதிய catalog புத்தகம்",
    new_catalog_copy: "கீழே விவரங்களை நிரப்பவும். Save செய்த பிறகு catalog-ல் கிடைக்கும்.",
    delete_book_title: "புத்தகம் நீக்கு",
    delete_book_copy: "Catalog-ல் இருந்து நீக்க book ID உள்ளிடவும்.",
    start_voice_add: "குரல் மூலம் புத்தகம் சேர்க்க",
    start_voice_delete: "குரல் மூலம் நீக்கு",
    book_title_placeholder: "புத்தக தலைப்பு",
    author_placeholder: "ஆசிரியர்",
    language_placeholder: "மொழி",
    select_category: "Category தேர்வு",
    academic: "கல்வி",
    comics: "காமிக்ஸ்",
    novels: "நாவல்கள்",
    general: "பொது",
    buy_price_placeholder: "வாங்கும் விலை",
    rent_price_placeholder: "வாடகை விலை",
    stock_placeholder: "Stock எண்ணிக்கை",
    add_book_button: "புத்தகம் சேர்க்க",
    delete_book_button: "புத்தகம் நீக்கு",
    buy_copy: "வாங்க அல்லது வாடகைக்கு user ID மற்றும் book ID உள்ளிடவும்.",
    start_voice_buy: "குரல் Buy/Rent தொடங்கு",
    user_id_placeholder: "User ID",
    book_id_placeholder: "Book ID",
    buy_option: "வாங்க",
    rent_option: "வாடகை",
    submit: "சமர்ப்பி",
    sell_copy: "புத்தகம் விற்று stock அதிகரிக்க இந்த page-ஐ பயன்படுத்தவும்.",
    start_voice_sell: "குரல் Sell தொடங்கு",
    sell_button: "புத்தகம் விற்க",
    catalog_copy: "கிடைக்கும் புத்தகங்களை தேடி பார்க்கவும்.",
    voice_search_title: "குரல் தேடல்",
    voice_search_copy: "புத்தக பெயர் அல்லது recommendation request சொல்லுங்கள்.",
    voice_output: "குரல் வெளியீடு",
    search_placeholder: "தலைப்பு அல்லது ஆசிரியர் மூலம் தேடுங்கள்",
    all_categories: "அனைத்து category",
    search: "தேடு",
    showcase_catalog_title: "பட்டியல்",
    showcase_catalog_copy: "வகைப்படி புத்தகங்களை விரைவாக காணுங்கள்.",
    showcase_buy_title: "வாங்க அல்லது வாடகைக்கு",
    showcase_buy_copy: "பரிவர்த்தனைகளுக்கு தனி pages பயன்படுத்துங்கள்.",
    showcase_sell_title: "புத்தகங்கள் விற்க",
    showcase_sell_copy: "Sell page மூலம் stock அதிகரிக்கவும்.",
  });
  Object.assign(text.kn, {
    nav_home: "ಮುಖಪುಟ",
    nav_register: "ನೋಂದಣಿ",
    nav_login: "ಲಾಗಿನ್",
    nav_logout: "ಲಾಗೌಟ್",
    nav_catalog: "ಕ್ಯಾಟಲಾಗ್",
    nav_add_book: "ಪುಸ್ತಕ ಸೇರಿಸಿ",
    nav_buy_rent: "ಖರೀದಿ/ಬಾಡಿಗೆ",
    nav_sell: "ಮಾರಾಟ",
    logged_guest: "ಲಾಗಿನ್: Guest",
    logged_in: "ಲಾಗಿನ್: {name} (ID: {id})",
    logout_user: "{name} ಲಾಗೌಟ್",
    get_started: "ಪ್ರಾರಂಭಿಸಿ",
    browse_catalog: "ಕ್ಯಾಟಲಾಗ್ ನೋಡಿ",
    register_copy_1: "ಪುಸ್ತಕ ಮಳಿಗೆಯನ್ನು ಬಳಸಲು ಹೊಸ ಬಳಕೆದಾರರನ್ನು ರಚಿಸಿ.",
    register_copy_2: "ಮೊದಲು ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ. ನಂತರ email ನಮೂದಿಸಿ.",
    speak_instructions: "ಸೂಚನೆಗಳನ್ನು ಕೇಳಿ",
    name_placeholder: "ಹೆಸರು",
    email_placeholder: "Email",
    registered_email_placeholder: "ನೋಂದಾಯಿತ email",
    create_account: "Account ರಚಿಸಿ",
    login_copy: "ಮುಂದುವರಿಯಲು ನೋಂದಾಯಿತ email ನಮೂದಿಸಿ.",
    login_button: "ಲಾಗಿನ್",
    add_copy: "ಹೊಸ ಪುಸ್ತಕದ ವಿವರಗಳನ್ನು catalog database-ಗೆ save ಮಾಡಿ.",
    new_catalog_item: "ಹೊಸ catalog ಪುಸ್ತಕ",
    new_catalog_copy: "ಕೆಳಗಿನ ವಿವರಗಳನ್ನು ತುಂಬಿ. Save ಮಾಡಿದ ನಂತರ catalog-ನಲ್ಲಿ ಲಭ್ಯವಾಗುತ್ತದೆ.",
    delete_book_title: "ಪುಸ್ತಕ ಅಳಿಸಿ",
    delete_book_copy: "Catalog-ನಿಂದ ಅಳಿಸಲು book ID ನಮೂದಿಸಿ.",
    start_voice_add: "ಧ್ವನಿಯಿಂದ ಪುಸ್ತಕ ಸೇರಿಸಿ",
    start_voice_delete: "ಧ್ವನಿಯಿಂದ ಅಳಿಸಿ",
    book_title_placeholder: "ಪುಸ್ತಕ ಶೀರ್ಷಿಕೆ",
    author_placeholder: "ಲೇಖಕ",
    language_placeholder: "ಭಾಷೆ",
    select_category: "Category ಆಯ್ಕೆ",
    academic: "ಶೈಕ್ಷಣಿಕ",
    comics: "ಕಾಮಿಕ್ಸ್",
    novels: "ಕಾದಂಬರಿಗಳು",
    general: "ಸಾಮಾನ್ಯ",
    buy_price_placeholder: "ಖರೀದಿ ಬೆಲೆ",
    rent_price_placeholder: "ಬಾಡಿಗೆ ಬೆಲೆ",
    stock_placeholder: "Stock ಸಂಖ್ಯೆ",
    add_book_button: "ಪುಸ್ತಕ ಸೇರಿಸಿ",
    delete_book_button: "ಪುಸ್ತಕ ಅಳಿಸಿ",
    buy_copy: "ಖರೀದಿ ಅಥವಾ ಬಾಡಿಗೆಗೆ user ID ಮತ್ತು book ID ನಮೂದಿಸಿ.",
    start_voice_buy: "ಧ್ವನಿ Buy/Rent ಪ್ರಾರಂಭಿಸಿ",
    user_id_placeholder: "User ID",
    book_id_placeholder: "Book ID",
    buy_option: "ಖರೀದಿ",
    rent_option: "ಬಾಡಿಗೆ",
    submit: "ಸಲ್ಲಿಸಿ",
    sell_copy: "ಪುಸ್ತಕ ಮಾರಾಟ ಮಾಡಿ stock ಹೆಚ್ಚಿಸಲು ಈ page ಬಳಸಿ.",
    start_voice_sell: "ಧ್ವನಿ Sell ಪ್ರಾರಂಭಿಸಿ",
    sell_button: "ಪುಸ್ತಕ ಮಾರಾಟ ಮಾಡಿ",
    catalog_copy: "ಲಭ್ಯ ಪುಸ್ತಕಗಳನ್ನು ಹುಡುಕಿ ನೋಡಿ.",
    voice_search_title: "ಧ್ವನಿ ಹುಡುಕಾಟ",
    voice_search_copy: "ಪುಸ್ತಕದ ಹೆಸರು ಅಥವಾ recommendation request ಹೇಳಿ.",
    voice_output: "ಧ್ವನಿ output",
    search_placeholder: "ಶೀರ್ಷಿಕೆ ಅಥವಾ ಲೇಖಕರಿಂದ ಹುಡುಕಿ",
    all_categories: "ಎಲ್ಲಾ category",
    search: "ಹುಡುಕಿ",
    showcase_catalog_title: "ಕ್ಯಾಟಲಾಗ್",
    showcase_catalog_copy: "ವರ್ಗದ ಪ್ರಕಾರ ಪುಸ್ತಕಗಳನ್ನು ಬೇಗ ಕಂಡುಹಿಡಿಯಿರಿ.",
    showcase_buy_title: "ಖರೀದಿ ಅಥವಾ ಬಾಡಿಗೆ",
    showcase_buy_copy: "ವಹಿವಾಟುಗಳಿಗೆ ಪ್ರತ್ಯೇಕ pages ಬಳಸಿ.",
    showcase_sell_title: "ಪುಸ್ತಕಗಳನ್ನು ಮಾರಾಟ ಮಾಡಿ",
    showcase_sell_copy: "Sell page ಮೂಲಕ stock ಹೆಚ್ಚಿಸಿ.",
  });
  Object.assign(text.ml, {
    nav_home: "ഹോം",
    nav_register: "രജിസ്റ്റർ",
    nav_login: "ലോഗിൻ",
    nav_logout: "ലോഗൗട്ട്",
    nav_catalog: "കാറ്റലോഗ്",
    nav_add_book: "പുസ്തകം ചേർക്കുക",
    nav_buy_rent: "വാങ്ങുക/വാടക",
    nav_sell: "വിൽക്കുക",
    logged_guest: "ലോഗിൻ: Guest",
    logged_in: "ലോഗിൻ: {name} (ID: {id})",
    logout_user: "{name} ലോഗൗട്ട്",
    get_started: "തുടങ്ങുക",
    browse_catalog: "കാറ്റലോഗ് കാണുക",
    register_copy_1: "പുസ്തകശാല ഉപയോഗിക്കാൻ പുതിയ ഉപയോക്താവിനെ സൃഷ്ടിക്കുക.",
    register_copy_2: "ആദ്യം നിങ്ങളുടെ പേര് നൽകുക. തുടർന്ന് email നൽകുക.",
    speak_instructions: "നിർദ്ദേശങ്ങൾ കേൾക്കുക",
    name_placeholder: "പേര്",
    email_placeholder: "Email",
    registered_email_placeholder: "രജിസ്റ്റർ ചെയ്ത email",
    create_account: "Account സൃഷ്ടിക്കുക",
    login_copy: "തുടരാൻ രജിസ്റ്റർ ചെയ്ത email നൽകുക.",
    login_button: "ലോഗിൻ",
    add_copy: "പുതിയ പുസ്തക വിവരം catalog database-ൽ save ചെയ്യുക.",
    new_catalog_item: "പുതിയ catalog പുസ്തകം",
    new_catalog_copy: "താഴെയുള്ള വിവരങ്ങൾ പൂരിപ്പിക്കുക. Save ചെയ്താൽ catalog-ൽ ലഭ്യമാകും.",
    delete_book_title: "പുസ്തകം നീക്കം ചെയ്യുക",
    delete_book_copy: "Catalog-ൽ നിന്ന് നീക്കാൻ book ID നൽകുക.",
    start_voice_add: "വോയ്സ് ഉപയോഗിച്ച് പുസ്തകം ചേർക്കുക",
    start_voice_delete: "വോയ്സ് ഉപയോഗിച്ച് നീക്കുക",
    book_title_placeholder: "പുസ്തക ശീർഷകം",
    author_placeholder: "രചയിതാവ്",
    language_placeholder: "ഭാഷ",
    select_category: "Category തിരഞ്ഞെടുക്കുക",
    academic: "അക്കാദമിക്",
    comics: "കോമിക്സ്",
    novels: "നോവലുകൾ",
    general: "ജനറൽ",
    buy_price_placeholder: "വാങ്ങൽ വില",
    rent_price_placeholder: "വാടക വില",
    stock_placeholder: "Stock എണ്ണം",
    add_book_button: "പുസ്തകം ചേർക്കുക",
    delete_book_button: "പുസ്തകം നീക്കം ചെയ്യുക",
    buy_copy: "വാങ്ങാൻ അല്ലെങ്കിൽ വാടകയ്ക്ക് user IDയും book IDയും നൽകുക.",
    start_voice_buy: "വോയ്സ് Buy/Rent ആരംഭിക്കുക",
    user_id_placeholder: "User ID",
    book_id_placeholder: "Book ID",
    buy_option: "വാങ്ങുക",
    rent_option: "വാടക",
    submit: "സമർപ്പിക്കുക",
    sell_copy: "പുസ്തകം വിറ്റ് stock വർധിപ്പിക്കാൻ ഈ page ഉപയോഗിക്കുക.",
    start_voice_sell: "വോയ്സ് Sell ആരംഭിക്കുക",
    sell_button: "പുസ്തകം വിൽക്കുക",
    catalog_copy: "ലഭ്യമായ പുസ്തകങ്ങൾ തിരയുകയും കാണുകയും ചെയ്യുക.",
    voice_search_title: "വോയ്സ് തിരയൽ",
    voice_search_copy: "പുസ്തകത്തിന്റെ പേര് അല്ലെങ്കിൽ recommendation request പറയൂ.",
    voice_output: "വോയ്സ് output",
    search_placeholder: "ശീർഷകം അല്ലെങ്കിൽ രചയിതാവ് ഉപയോഗിച്ച് തിരയുക",
    all_categories: "എല്ലാ category",
    search: "തിരയുക",
    showcase_catalog_title: "കാറ്റലോഗ്",
    showcase_catalog_copy: "വിഭാഗം അനുസരിച്ച് പുസ്തകങ്ങൾ വേഗത്തിൽ കണ്ടെത്തുക.",
    showcase_buy_title: "വാങ്ങുക അല്ലെങ്കിൽ വാടകയ്ക്ക് എടുക്കുക",
    showcase_buy_copy: "ഇടപാടുകൾക്ക് പ്രത്യേക pages ഉപയോഗിക്കുക.",
    showcase_sell_title: "പുസ്തകങ്ങൾ വിൽക്കുക",
    showcase_sell_copy: "Sell page വഴി stock കൂട്ടുക.",
  });
  return { ...text.en, ...(text[language] || {}) };
}

function applyPageLanguage(language = getGlobalLanguage()) {
  const t = getPageText(language);
  document.documentElement.lang = language;
  const titleByPath = {
    "/": t.home_title,
    "/register": t.register_title,
    "/login": t.login_title,
    "/cart": t.cart_title,
    "/add-book": t.add_title,
    "/buy-rent": t.buy_title,
    "/sell": t.sell_title,
    "/catalog": t.catalog_title,
    "/notifications": t.notifications_title,
  };
  document.title = `${titleByPath[window.location.pathname] || t.brand} | ${t.brand}`;
  document.querySelectorAll("#homeVoiceLanguage, #voiceLanguage, #userLang, .global-language-select").forEach((select) => {
    select.value = language;
  });

  setText(".hero-copy h1", t.home_title);
  setText(".pill", t.home_pill);
  setText(".subtitle", t.home_copy);
  setText(".showcase-label", t.highlights);
  setText(".showcase-stat strong", t.highlight_title);
  setText(".showcase-stat span", t.highlight_copy);
  const showcaseItems = document.querySelectorAll(".showcase-item");
  if (showcaseItems[0]) {
    showcaseItems[0].querySelector("strong").textContent = t.showcase_catalog_title;
    showcaseItems[0].querySelector("span").textContent = t.showcase_catalog_copy;
  }
  if (showcaseItems[1]) {
    showcaseItems[1].querySelector("strong").textContent = t.showcase_buy_title;
    showcaseItems[1].querySelector("span").textContent = t.showcase_buy_copy;
  }
  if (showcaseItems[2]) {
    showcaseItems[2].querySelector("strong").textContent = t.showcase_sell_title;
    showcaseItems[2].querySelector("span").textContent = t.showcase_sell_copy;
  }
  setText("#playHomeGuideBtn", t.speak_selected);
  setText("#startHomeVoiceBtn", t.home_voice_button);
  setResult("homeVoiceResult", t.home_voice_ready);
  setText('.hero-actions a[href="/register"]', t.get_started);
  setText('.hero-actions a[href="/catalog"]', t.browse_catalog);
  setText(".navbar-brand", t.brand);
  setText('.nav-link[href="/"]', t.nav_home);
  setText('.nav-link[href="/register"]', t.nav_register);
  setText('.nav-link[href="/login"]', t.nav_login);
  setText('.nav-link[href="/catalog"]', t.nav_catalog);
  setText('.nav-link[href="/cart"]', t.nav_cart);
  setText('.nav-link[href="/add-book"]', t.nav_add_book);
  setText('.nav-link[href="/buy-rent"]', t.nav_buy_rent);
  setText('.nav-link[href="/sell"]', t.nav_sell);
  setText('.nav-link[href="/notifications"]', t.nav_notifications);
  document.querySelectorAll(".logout-link").forEach((link) => {
    const user = getLoggedInUser();
    link.textContent = user ? t.logout_user.replace("{name}", user.name) : t.nav_logout;
  });

  setText(".page-title", {
    "/register": t.register_title,
    "/login": t.login_title,
    "/cart": t.cart_title,
    "/add-book": t.add_title,
    "/buy-rent": t.buy_title,
    "/sell": t.sell_title,
    "/catalog": t.catalog_title,
    "/notifications": t.notifications_title,
  }[window.location.pathname]);

  if (window.location.pathname === "/register") {
    const copies = document.querySelectorAll(".page-copy");
    if (copies[0]) copies[0].textContent = t.register_copy_1;
    if (copies[1]) copies[1].textContent = t.register_copy_2;
    setText("#registerVoicePromptBtn", t.speak_instructions);
    setText("#registerVoiceInputBtn", t.start_voice_register);
    setPlaceholder("#userName", t.name_placeholder);
    setPlaceholder("#userEmail", t.email_placeholder);
    setText("#userForm button[type='submit']", t.create_account);
  }

  if (window.location.pathname === "/login") {
    setText(".page-copy", t.login_copy);
    setText("#loginVoiceBtn", t.start_voice_login);
    setPlaceholder("#loginEmail", t.registered_email_placeholder);
    setText("#loginForm button[type='submit']", t.login_button);
  }

  if (window.location.pathname === "/catalog") {
    setText(".page-copy", t.catalog_copy);
    setText(".voice-panel-copy strong", t.voice_search_title);
    setText(".voice-panel-copy span", t.voice_search_copy);
    setText(".voice-output-toggle span", t.voice_output);
    setText("#voiceSearchBtn", t.start_voice_search);
    setPlaceholder("#searchText", t.search_placeholder);
    setText('#searchCategory option[value=""]', t.all_categories);
    setText('#searchCategory option[value="academic"]', t.academic);
    setText('#searchCategory option[value="comics"]', t.comics);
    setText('#searchCategory option[value="novels"]', t.novels);
    setText('#searchCategory option[value="general"]', t.general);
    setText("#searchForm button[type='submit']", t.search);
    document.querySelectorAll(".add-to-cart-btn").forEach((button) => {
      button.textContent = t.add_to_cart;
    });
  }

  if (window.location.pathname === "/cart") {
    setText(".page-copy", t.cart_copy);
    setText("#continueShoppingBtn", t.continue_shopping);
    setText("#clearCartBtn", t.clear_cart);
    setText("#proceedToBuyRentBtn", t.proceed_to_buy_rent);
    setText("#cartVoiceBtn", "Start Voice Cart");
  }

  if (window.location.pathname === "/add-book") {
    setText(".page-copy", t.add_copy);
    const entryStrong = document.querySelectorAll(".book-entry-copy strong");
    const entrySpan = document.querySelectorAll(".book-entry-copy span");
    if (entryStrong[0]) entryStrong[0].textContent = t.new_catalog_item;
    if (entrySpan[0]) entrySpan[0].textContent = t.new_catalog_copy;
    if (entryStrong[1]) entryStrong[1].textContent = t.delete_book_title;
    if (entrySpan[1]) entrySpan[1].textContent = t.delete_book_copy;
    setText("#addBookVoiceBtn", t.start_voice_add);
    setText("#deleteBookVoiceBtn", t.start_voice_delete);
    setPlaceholder("#bookTitle", t.book_title_placeholder);
    setPlaceholder("#bookAuthor", t.author_placeholder);
    setPlaceholder("#bookLanguage", t.language_placeholder);
    setText('#bookCategory option[value=""]', t.select_category);
    setText('#bookCategory option[value="academic"]', t.academic);
    setText('#bookCategory option[value="comics"]', t.comics);
    setText('#bookCategory option[value="novels"]', t.novels);
    setText('#bookCategory option[value="general"]', t.general);
    setPlaceholder("#bookPriceBuy", t.buy_price_placeholder);
    setPlaceholder("#bookPriceRent", t.rent_price_placeholder);
    setPlaceholder("#bookStockCount", t.stock_placeholder);
    setText("#addBookForm button[type='submit']", t.add_book_button);
    setPlaceholder("#deleteBookId", t.book_id_placeholder);
    setText("#deleteBookForm button[type='submit']", t.delete_book_button);
  }

  if (window.location.pathname === "/buy-rent") {
    setText(".page-copy", t.buy_copy);
    setText("#txnVoiceBtn", t.start_voice_buy);
    setPlaceholder("#txnUserId", t.user_id_placeholder);
    setPlaceholder("#txnBookId", t.book_id_placeholder);
    setText('#txnAction option[value="buy"]', t.buy_option);
    setText('#txnAction option[value="rent"]', t.rent_option);
    setText("#txnForm button[type='submit']", t.submit);
  }

  if (window.location.pathname === "/sell") {
    setText(".page-copy", t.sell_copy);
    setText("#sellVoiceBtn", t.start_voice_sell);
    setPlaceholder("#sellUserId", t.user_id_placeholder);
    setPlaceholder("#sellBookId", t.book_id_placeholder);
    setText("#sellForm button[type='submit']", t.sell_button);
  }

  if (window.location.pathname === "/notifications") {
    setText(".page-copy", t.notifications_copy);
    setText("#loadNotificationsBtn", t.load_notifications);
    setText("#generateNotificationsBtn", t.generate_notifications);
  }
}

function setupGlobalLanguagePreference() {
  const bindLanguageSelect = (select) => {
    if (!select || select.dataset.languageBound === "true") return;
    select.dataset.languageBound = "true";
    select.value = getGlobalLanguage();
    select.addEventListener("change", () => {
      setGlobalLanguage(select.value || "en");
      applyPageLanguage(getGlobalLanguage());
    });
  };

  document.querySelectorAll("#homeVoiceLanguage, #voiceLanguage, #userLang, .global-language-select").forEach(bindLanguageSelect);
  applyPageLanguage(getGlobalLanguage());
  window.addEventListener("storage", (event) => {
    if (event.key === GLOBAL_LANGUAGE_KEY) {
      applyPageLanguage(getGlobalLanguage());
    }
  });
}

function getCatalogSelectedLanguage() {
  const languageEl = document.getElementById("voiceLanguage");
  return languageEl?.value || getGlobalLanguage();
}

function getVoiceText(language = getGlobalLanguage(), key, value = "") {
  const messages = {
    en: {
      voice_unsupported: "Voice input is not supported in this browser.",
      voice_output_unsupported: "Voice output is not supported in this browser.",
      speaking: "Speaking instructions...",
      listening: "Listening...",
      no_speech_retry: "I did not catch that. Please say it clearly after the prompt.",
      no_speech_stop: "I did not hear anything. Press the voice button and try again.",
      clean_failed: `I heard "${value}", but could not understand it. Please try again.`,
      value_entered: `${value} entered.`,
      completed: "Voice entry completed.",
      name_prompt: "Enter your name.",
      name_listening: "Listening... say your name.",
      email_prompt: "Enter your email.",
      email_listening: "Listening... say your email.",
      name_email_done: "Name and email entered. Check the boxes, then create account.",
      login_done: "Email entered. Press login.",
      add_done: "Book details entered. Check them, then press add book.",
      delete_done: "Book ID entered. Check it, then press delete book.",
      txn_done: "Transaction details entered. Check them, then press submit.",
      sell_done: "Sell details entered. Check them, then press sell book.",
      book_title_prompt: "Enter book title.",
      book_title_listening: "Listening... say the book title.",
      author_prompt: "Enter author name.",
      author_listening: "Listening... say the author.",
      language_prompt: "Enter book language.",
      language_listening: "Listening... say the language.",
      category_prompt: "Enter category. Say academic, comics, novels, or general.",
      category_listening: "Listening... say the category.",
      buy_price_prompt: "Enter buy price.",
      buy_price_listening: "Listening... say the buy price.",
      rent_price_prompt: "Enter rent price.",
      rent_price_listening: "Listening... say the rent price.",
      stock_prompt: "Enter stock count.",
      stock_listening: "Listening... say the stock count.",
      delete_book_prompt: "Enter book ID to delete.",
      user_id_prompt: "Enter your user ID.",
      user_id_listening: "Listening... say your user ID.",
      book_id_prompt: "Enter book ID.",
      book_id_listening: "Listening... say the book ID.",
      action_prompt: "Say buy or rent.",
      action_listening: "Listening... say buy or rent.",
      catalog_prompt: "Say a book title, author name, or recommendation request.",
      catalog_starting: "Speaking search instructions...",
    },
    hi: {
      voice_unsupported: "इस ब्राउज़र में voice input support नहीं है.",
      voice_output_unsupported: "इस ब्राउज़र में voice output support नहीं है.",
      speaking: "निर्देश बोले जा रहे हैं...",
      listening: "सुन रहा हूं...",
      no_speech_retry: "मैं सुन नहीं पाया. कृपया prompt के बाद साफ बोलिए.",
      no_speech_stop: "मैं कुछ सुन नहीं पाया. Voice button दबाकर फिर कोशिश करें.",
      clean_failed: `मैंने "${value}" सुना, लेकिन समझ नहीं पाया. कृपया फिर कोशिश करें.`,
      value_entered: `${value} दर्ज हो गया.`,
      completed: "Voice entry पूरी हो गई.",
      name_prompt: "अपना नाम बताइए.",
      name_listening: "सुन रहा हूं... अपना नाम बोलिए.",
      email_prompt: "अपना email बताइए.",
      email_listening: "सुन रहा हूं... अपना email बोलिए.",
      name_email_done: "नाम और email दर्ज हो गए. Check करके account बनाइए.",
      login_done: "Email दर्ज हो गया. Login दबाइए.",
      add_done: "Book details दर्ज हो गईं. Check करके add book दबाइए.",
      delete_done: "Book ID दर्ज हो गई. Check करके delete book दबाइए.",
      txn_done: "Transaction details दर्ज हो गईं. Check करके submit दबाइए.",
      sell_done: "Sell details दर्ज हो गईं. Check करके sell book दबाइए.",
      book_title_prompt: "Book title बताइए.",
      book_title_listening: "सुन रहा हूं... book title बोलिए.",
      author_prompt: "Author name बताइए.",
      author_listening: "सुन रहा हूं... author बोलिए.",
      language_prompt: "Book language बताइए.",
      language_listening: "सुन रहा हूं... language बोलिए.",
      category_prompt: "Category बताइए. Academic, comics, novels या general बोलिए.",
      category_listening: "सुन रहा हूं... category बोलिए.",
      buy_price_prompt: "Buy price बताइए.",
      buy_price_listening: "सुन रहा हूं... buy price बोलिए.",
      rent_price_prompt: "Rent price बताइए.",
      rent_price_listening: "सुन रहा हूं... rent price बोलिए.",
      stock_prompt: "Stock count बताइए.",
      stock_listening: "सुन रहा हूं... stock count बोलिए.",
      delete_book_prompt: "Delete करने के लिए book ID बताइए.",
      user_id_prompt: "अपना user ID बताइए.",
      user_id_listening: "सुन रहा हूं... user ID बोलिए.",
      book_id_prompt: "Book ID बताइए.",
      book_id_listening: "सुन रहा हूं... book ID बोलिए.",
      action_prompt: "Buy या rent बोलिए.",
      action_listening: "सुन रहा हूं... buy या rent बोलिए.",
      catalog_prompt: "Book title, author name, या recommendation request बोलिए.",
      catalog_starting: "Search instructions बोले जा रहे हैं...",
    },
    te: {
      voice_unsupported: "ఈ browser లో voice input support లేదు.",
      voice_output_unsupported: "ఈ browser లో voice output support లేదు.",
      speaking: "సూచనలు చెబుతున్నాను...",
      listening: "వింటున్నాను...",
      no_speech_retry: "నేను వినలేకపోయాను. Prompt తర్వాత స్పష్టంగా చెప్పండి.",
      no_speech_stop: "ఏమీ వినిపించలేదు. Voice button నొక్కి మళ్లీ ప్రయత్నించండి.",
      clean_failed: `నేను "${value}" విన్నాను, కానీ అర్థం కాలేదు. మళ్లీ ప్రయత్నించండి.`,
      value_entered: `${value} నమోదు అయ్యింది.`,
      completed: "Voice entry పూర్తయింది.",
      name_prompt: "మీ పేరు చెప్పండి.",
      name_listening: "వింటున్నాను... మీ పేరు చెప్పండి.",
      email_prompt: "మీ email చెప్పండి.",
      email_listening: "వింటున్నాను... మీ email చెప్పండి.",
      name_email_done: "పేరు మరియు email నమోదు అయ్యాయి. Check చేసి account create చేయండి.",
      login_done: "Email నమోదు అయ్యింది. Login నొక్కండి.",
      add_done: "Book details నమోదు అయ్యాయి. Check చేసి add book నొక్కండి.",
      delete_done: "Book ID నమోదు అయ్యింది. Check చేసి delete book నొక్కండి.",
      txn_done: "Transaction details నమోదు అయ్యాయి. Check చేసి submit నొక్కండి.",
      sell_done: "Sell details నమోదు అయ్యాయి. Check చేసి sell book నొక్కండి.",
      book_title_prompt: "Book title చెప్పండి.",
      book_title_listening: "వింటున్నాను... book title చెప్పండి.",
      author_prompt: "Author name చెప్పండి.",
      author_listening: "వింటున్నాను... author చెప్పండి.",
      language_prompt: "Book language చెప్పండి.",
      language_listening: "వింటున్నాను... language చెప్పండి.",
      category_prompt: "Category చెప్పండి. Academic, comics, novels లేదా general చెప్పండి.",
      category_listening: "వింటున్నాను... category చెప్పండి.",
      buy_price_prompt: "Buy price చెప్పండి.",
      buy_price_listening: "వింటున్నాను... buy price చెప్పండి.",
      rent_price_prompt: "Rent price చెప్పండి.",
      rent_price_listening: "వింటున్నాను... rent price చెప్పండి.",
      stock_prompt: "Stock count చెప్పండి.",
      stock_listening: "వింటున్నాను... stock count చెప్పండి.",
      delete_book_prompt: "Delete చేయడానికి book ID చెప్పండి.",
      user_id_prompt: "మీ user ID చెప్పండి.",
      user_id_listening: "వింటున్నాను... user ID చెప్పండి.",
      book_id_prompt: "Book ID చెప్పండి.",
      book_id_listening: "వింటున్నాను... book ID చెప్పండి.",
      action_prompt: "Buy లేదా rent చెప్పండి.",
      action_listening: "వింటున్నాను... buy లేదా rent చెప్పండి.",
      catalog_prompt: "Book title, author name, లేదా recommendation request చెప్పండి.",
      catalog_starting: "Search instructions చెబుతున్నాను...",
    },
  };
  messages.ta = {
    voice_unsupported: "இந்த browser voice input support செய்யவில்லை.",
    voice_output_unsupported: "இந்த browser voice output support செய்யவில்லை.",
    speaking: "வழிமுறைகள் பேசப்படுகின்றன...",
    listening: "கேட்கிறேன்...",
    no_speech_retry: "நான் கேட்கவில்லை. Prompt முடிந்த பிறகு தெளிவாக பேசுங்கள்.",
    no_speech_stop: "எதுவும் கேட்கவில்லை. Voice button அழுத்தி மீண்டும் முயற்சிக்கவும்.",
    clean_failed: `"${value}" என்று கேட்டேன், ஆனால் புரியவில்லை. மீண்டும் முயற்சிக்கவும்.`,
    value_entered: `${value} பதிவு செய்யப்பட்டது.`,
    completed: "Voice entry முடிந்தது.",
    name_prompt: "உங்கள் பெயரை சொல்லுங்கள்.",
    name_listening: "கேட்கிறேன்... உங்கள் பெயரை சொல்லுங்கள்.",
    email_prompt: "உங்கள் email சொல்லுங்கள்.",
    email_listening: "கேட்கிறேன்... உங்கள் email சொல்லுங்கள்.",
    name_email_done: "பெயரும் email-மும் பதிவு செய்யப்பட்டது. சரிபார்த்து account create செய்யுங்கள்.",
    login_done: "Email பதிவு செய்யப்பட்டது. Login அழுத்துங்கள்.",
    add_done: "Book details பதிவு செய்யப்பட்டது. சரிபார்த்து add book அழுத்துங்கள்.",
    delete_done: "Book ID பதிவு செய்யப்பட்டது. சரிபார்த்து delete book அழுத்துங்கள்.",
    txn_done: "Transaction details பதிவு செய்யப்பட்டது. சரிபார்த்து submit அழுத்துங்கள்.",
    sell_done: "Sell details பதிவு செய்யப்பட்டது. சரிபார்த்து sell book அழுத்துங்கள்.",
    book_title_prompt: "Book title சொல்லுங்கள்.",
    book_title_listening: "கேட்கிறேன்... book title சொல்லுங்கள்.",
    author_prompt: "Author name சொல்லுங்கள்.",
    author_listening: "கேட்கிறேன்... author சொல்லுங்கள்.",
    language_prompt: "Book language சொல்லுங்கள்.",
    language_listening: "கேட்கிறேன்... language சொல்லுங்கள்.",
    category_prompt: "Category சொல்லுங்கள். Academic, comics, novels அல்லது general சொல்லுங்கள்.",
    category_listening: "கேட்கிறேன்... category சொல்லுங்கள்.",
    buy_price_prompt: "Buy price சொல்லுங்கள்.",
    buy_price_listening: "கேட்கிறேன்... buy price சொல்லுங்கள்.",
    rent_price_prompt: "Rent price சொல்லுங்கள்.",
    rent_price_listening: "கேட்கிறேன்... rent price சொல்லுங்கள்.",
    stock_prompt: "Stock count சொல்லுங்கள்.",
    stock_listening: "கேட்கிறேன்... stock count சொல்லுங்கள்.",
    delete_book_prompt: "Delete செய்ய book ID சொல்லுங்கள்.",
    user_id_prompt: "உங்கள் user ID சொல்லுங்கள்.",
    user_id_listening: "கேட்கிறேன்... user ID சொல்லுங்கள்.",
    book_id_prompt: "Book ID சொல்லுங்கள்.",
    book_id_listening: "கேட்கிறேன்... book ID சொல்லுங்கள்.",
    action_prompt: "Buy அல்லது rent சொல்லுங்கள்.",
    action_listening: "கேட்கிறேன்... buy அல்லது rent சொல்லுங்கள்.",
    catalog_prompt: "Book title, author name, அல்லது recommendation request சொல்லுங்கள்.",
    catalog_starting: "Search instructions பேசப்படுகின்றன...",
  };
  messages.kn = {
    voice_unsupported: "ಈ browser voice input support ಮಾಡುವುದಿಲ್ಲ.",
    voice_output_unsupported: "ಈ browser voice output support ಮಾಡುವುದಿಲ್ಲ.",
    speaking: "ಸೂಚನೆಗಳನ್ನು ಹೇಳುತ್ತಿದ್ದೇನೆ...",
    listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ...",
    no_speech_retry: "ನಾನು ಕೇಳಲಿಲ್ಲ. Prompt ಆದ ನಂತರ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ.",
    no_speech_stop: "ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. Voice button ಒತ್ತಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    clean_failed: `"${value}" ಎಂದು ಕೇಳಿದೆ, ಆದರೆ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`,
    value_entered: `${value} ದಾಖಲಿಸಲಾಗಿದೆ.`,
    completed: "Voice entry ಮುಗಿದಿದೆ.",
    name_prompt: "ನಿಮ್ಮ ಹೆಸರನ್ನು ಹೇಳಿ.",
    name_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... ನಿಮ್ಮ ಹೆಸರನ್ನು ಹೇಳಿ.",
    email_prompt: "ನಿಮ್ಮ email ಹೇಳಿ.",
    email_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... ನಿಮ್ಮ email ಹೇಳಿ.",
    name_email_done: "ಹೆಸರು ಮತ್ತು email ದಾಖಲಿಸಲಾಗಿದೆ. ಪರಿಶೀಲಿಸಿ account create ಮಾಡಿ.",
    login_done: "Email ದಾಖಲಿಸಲಾಗಿದೆ. Login ಒತ್ತಿ.",
    add_done: "Book details ದಾಖಲಿಸಲಾಗಿದೆ. ಪರಿಶೀಲಿಸಿ add book ಒತ್ತಿ.",
    delete_done: "Book ID ದಾಖಲಿಸಲಾಗಿದೆ. ಪರಿಶೀಲಿಸಿ delete book ಒತ್ತಿ.",
    txn_done: "Transaction details ದಾಖಲಿಸಲಾಗಿದೆ. ಪರಿಶೀಲಿಸಿ submit ಒತ್ತಿ.",
    sell_done: "Sell details ದಾಖಲಿಸಲಾಗಿದೆ. ಪರಿಶೀಲಿಸಿ sell book ಒತ್ತಿ.",
    book_title_prompt: "Book title ಹೇಳಿ.",
    book_title_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... book title ಹೇಳಿ.",
    author_prompt: "Author name ಹೇಳಿ.",
    author_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... author ಹೇಳಿ.",
    language_prompt: "Book language ಹೇಳಿ.",
    language_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... language ಹೇಳಿ.",
    category_prompt: "Category ಹೇಳಿ. Academic, comics, novels ಅಥವಾ general ಹೇಳಿ.",
    category_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... category ಹೇಳಿ.",
    buy_price_prompt: "Buy price ಹೇಳಿ.",
    buy_price_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... buy price ಹೇಳಿ.",
    rent_price_prompt: "Rent price ಹೇಳಿ.",
    rent_price_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... rent price ಹೇಳಿ.",
    stock_prompt: "Stock count ಹೇಳಿ.",
    stock_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... stock count ಹೇಳಿ.",
    delete_book_prompt: "Delete ಮಾಡಲು book ID ಹೇಳಿ.",
    user_id_prompt: "ನಿಮ್ಮ user ID ಹೇಳಿ.",
    user_id_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... user ID ಹೇಳಿ.",
    book_id_prompt: "Book ID ಹೇಳಿ.",
    book_id_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... book ID ಹೇಳಿ.",
    action_prompt: "Buy ಅಥವಾ rent ಹೇಳಿ.",
    action_listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ... buy ಅಥವಾ rent ಹೇಳಿ.",
    catalog_prompt: "Book title, author name, ಅಥವಾ recommendation request ಹೇಳಿ.",
    catalog_starting: "Search instructions ಹೇಳುತ್ತಿದ್ದೇನೆ...",
  };
  messages.ml = {
    voice_unsupported: "ഈ browser voice input support ചെയ്യുന്നില്ല.",
    voice_output_unsupported: "ഈ browser voice output support ചെയ്യുന്നില്ല.",
    speaking: "നിർദ്ദേശങ്ങൾ പറയുകയാണ്...",
    listening: "കേൾക്കുന്നു...",
    no_speech_retry: "ഞാൻ കേട്ടില്ല. Prompt കഴിഞ്ഞ് വ്യക്തമായി പറയൂ.",
    no_speech_stop: "ഒന്നും കേട്ടില്ല. Voice button അമർത്തി വീണ്ടും ശ്രമിക്കുക.",
    clean_failed: `"${value}" എന്ന് കേട്ടു, പക്ഷേ മനസ്സിലായില്ല. വീണ്ടും ശ്രമിക്കുക.`,
    value_entered: `${value} രേഖപ്പെടുത്തി.`,
    completed: "Voice entry പൂർത്തിയായി.",
    name_prompt: "നിങ്ങളുടെ പേര് പറയൂ.",
    name_listening: "കേൾക്കുന്നു... നിങ്ങളുടെ പേര് പറയൂ.",
    email_prompt: "നിങ്ങളുടെ email പറയൂ.",
    email_listening: "കേൾക്കുന്നു... നിങ്ങളുടെ email പറയൂ.",
    name_email_done: "പേരും email-ഉം രേഖപ്പെടുത്തി. പരിശോധിച്ച് account create ചെയ്യൂ.",
    login_done: "Email രേഖപ്പെടുത്തി. Login അമർത്തൂ.",
    add_done: "Book details രേഖപ്പെടുത്തി. പരിശോധിച്ച് add book അമർത്തൂ.",
    delete_done: "Book ID രേഖപ്പെടുത്തി. പരിശോധിച്ച് delete book അമർത്തൂ.",
    txn_done: "Transaction details രേഖപ്പെടുത്തി. പരിശോധിച്ച് submit അമർത്തൂ.",
    sell_done: "Sell details രേഖപ്പെടുത്തി. പരിശോധിച്ച് sell book അമർത്തൂ.",
    book_title_prompt: "Book title പറയൂ.",
    book_title_listening: "കേൾക്കുന്നു... book title പറയൂ.",
    author_prompt: "Author name പറയൂ.",
    author_listening: "കേൾക്കുന്നു... author പറയൂ.",
    language_prompt: "Book language പറയൂ.",
    language_listening: "കേൾക്കുന്നു... language പറയൂ.",
    category_prompt: "Category പറയൂ. Academic, comics, novels അല്ലെങ്കിൽ general പറയൂ.",
    category_listening: "കേൾക്കുന്നു... category പറയൂ.",
    buy_price_prompt: "Buy price പറയൂ.",
    buy_price_listening: "കേൾക്കുന്നു... buy price പറയൂ.",
    rent_price_prompt: "Rent price പറയൂ.",
    rent_price_listening: "കേൾക്കുന്നു... rent price പറയൂ.",
    stock_prompt: "Stock count പറയൂ.",
    stock_listening: "കേൾക്കുന്നു... stock count പറയൂ.",
    delete_book_prompt: "Delete ചെയ്യാൻ book ID പറയൂ.",
    user_id_prompt: "നിങ്ങളുടെ user ID പറയൂ.",
    user_id_listening: "കേൾക്കുന്നു... user ID പറയൂ.",
    book_id_prompt: "Book ID പറയൂ.",
    book_id_listening: "കേൾക്കുന്നു... book ID പറയൂ.",
    action_prompt: "Buy അല്ലെങ്കിൽ rent പറയൂ.",
    action_listening: "കേൾക്കുന്നു... buy അല്ലെങ്കിൽ rent പറയൂ.",
    catalog_prompt: "Book title, author name, അല്ലെങ്കിൽ recommendation request പറയൂ.",
    catalog_starting: "Search instructions പറയുകയാണ്...",
  };
  const languagePack = messages[language] || messages.en;
  return languagePack[key] || messages.en[key] || "";
}

function getCatalogText(language = getGlobalLanguage(), key, value = "") {
  const messages = {
    en: {
      loading: "Loading books...",
      no_books: "No books found.",
      showing: `Showing ${value} book${value === 1 ? "" : "s"}.`,
      voice_unsupported: "Voice search is not supported in this browser.",
      listening: "Listening... speak now.",
      processing: `Heard: "${value}". Processing...`,
      voice_failed: "Voice command failed",
      voice_error: `Voice search error: ${value}`,
    },
    hi: {
      loading: "Books load ho rahi hain...",
      no_books: "Koi book nahi mili.",
      showing: `${value} books dikh rahi hain.`,
      voice_unsupported: "Is browser mein voice search support nahi hai.",
      listening: "Sun raha hoon... ab boliye.",
      processing: `"${value}" suna gaya. Process kiya ja raha hai.`,
      voice_failed: "Voice command fail ho gaya.",
      voice_error: `Voice search error: ${value}`,
    },
    te: {
      loading: "Books load avutunnayi...",
      no_books: "Yemi books dorakaledu.",
      showing: `${value} books chupistunnamu.`,
      voice_unsupported: "Ee browser lo voice search support ledu.",
      listening: "Vintunnanu... ippudu matlaadandi.",
      processing: `"${value}" vini process chestunnamu.`,
      voice_failed: "Voice command fail ayyindi.",
      voice_error: `Voice search error: ${value}`,
    },
    ta: {
      loading: "Books load aagindrana...",
      no_books: "Oru book-um kidaikkavillai.",
      showing: `${value} books kaattappadugindrana.`,
      voice_unsupported: "Indha browser-il voice search support illai.",
      listening: "Ketkiren... ippO pesunga.",
      processing: `"${value}" ketkappattadhu. Process seigirOm.`,
      voice_failed: "Voice command tholviyadaindhadhu.",
      voice_error: `Voice search error: ${value}`,
    },
    kn: {
      loading: "Books load aguttive...",
      no_books: "Yavude books sigalilla.",
      showing: `${value} books torisalaguttide.`,
      voice_unsupported: "Ee browser nalli voice search support illa.",
      listening: "Keluttiddene... iga heli.",
      processing: `"${value}" kelisitu. Process maaduttideve.`,
      voice_failed: "Voice command fail ayitu.",
      voice_error: `Voice search error: ${value}`,
    },
    ml: {
      loading: "Books load cheyyunnu...",
      no_books: "Oru bookum kandethiyilla.",
      showing: `${value} books kaanikkunnu.`,
      voice_unsupported: "Ee browser-il voice search support illa.",
      listening: "Kelkkunnu... ippol samsarikkuka.",
      processing: `"${value}" kettittundu. Process cheyyunnu.`,
      voice_failed: "Voice command fail aayi.",
      voice_error: `Voice search error: ${value}`,
    },
  };

  const languagePack = messages[language] || messages.en;
  return languagePack[key] || messages.en[key] || "";
}

function getSpeechLocale(language) {
  return getSpeechLocaleCandidates(language)[0] || "en-IN";
}

function getSpeechLocaleCandidates(language) {
  const locales = {
    en: ["en-IN", "en-GB", "en-US", "en"],
    hi: ["hi-IN", "hi", "en-IN"],
    te: ["te-IN", "te", "en-IN"],
    ta: ["ta-IN", "ta", "en-IN"],
    kn: ["kn-IN", "kn", "en-IN"],
    ml: ["ml-IN", "ml", "en-IN"],
  };
  return locales[language] || locales.en;
}

function warmSpeechVoices() {
  if (!("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices();
}

function getLanguageVoiceHints(language = "en") {
  const hints = {
    en: ["english"],
    hi: ["hindi"],
    te: ["telugu"],
    ta: ["tamil"],
    kn: ["kannada"],
    ml: ["malayalam"],
  };
  return hints[language] || hints.en;
}

function getSpeechVoice(language = "en") {
  if (!("speechSynthesis" in window)) return null;

  const voices = window.speechSynthesis.getVoices();
  const localeCandidates = getSpeechLocaleCandidates(language).map((locale) => locale.toLowerCase());
  const languagePrefix = language.toLowerCase();
  const voiceHints = getLanguageVoiceHints(language);
  const selectedVoice =
    voices.find((voice) => localeCandidates.includes(voice.lang?.toLowerCase())) ||
    voices.find((voice) => localeCandidates.some((locale) => voice.lang?.toLowerCase().startsWith(locale))) ||
    voices.find((voice) => voice.lang?.toLowerCase().startsWith(`${languagePrefix}-`)) ||
    voices.find((voice) => voice.lang?.toLowerCase() === languagePrefix) ||
    voices.find((voice) => voiceHints.some((hint) => voice.name?.toLowerCase().includes(hint))) ||
    null;

  if (selectedVoice) return selectedVoice;

  // Only English should use an English fallback. For Indian languages, leaving
  // the voice unset lets the browser choose a matching installed voice if it can.
  if (languagePrefix === "en") {
    return voices.find((voice) => voice.lang?.toLowerCase().startsWith("en")) || null;
  }

  return null;
}

function hasCorruptedSpeechText(message = "") {
  return /[à-ÿ]{2,}/.test(message);
}

function getSpeechFallbackMessage(language = "en") {
  const messages = {
    hi: "Hindi voice output is limited in this browser. Continuing with English prompts.",
    te: "Voice output for Telugu is limited in this browser. Continuing with English prompts.",
    ta: "Voice output for Tamil is limited in this browser. Continuing with English prompts.",
    kn: "Voice output for Kannada is limited in this browser. Continuing with English prompts.",
    ml: "Voice output for Malayalam is limited in this browser. Continuing with English prompts.",
  };
  return messages[language] || "";
}

if ("speechSynthesis" in window) {
  warmSpeechVoices();
  if (typeof window.speechSynthesis.addEventListener === "function") {
    window.speechSynthesis.addEventListener("voiceschanged", warmSpeechVoices);
  } else {
    window.speechSynthesis.onvoiceschanged = warmSpeechVoices;
  }
}

function configureRecognition(recognition, language = getGlobalLanguage()) {
  recognition.lang = getSpeechLocale(language);
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;
  recognition.continuous = false;
}

function getRecognitionTranscripts(event) {
  const alternatives = Array.from(event?.results?.[0] || [])
    .map((option) => option?.transcript?.trim() || "")
    .filter(Boolean);
  return [...new Set(alternatives)];
}

function normalizeIndianEnglishCommandText(text = "") {
  let normalized = text
    .toLowerCase()
    .replace(/[^\w\s/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return "";

  const phraseReplacements = [
    [/\bcat\s*log\b/g, "catalog"],
    [/\bcatalogue\b/g, "catalog"],
    [/\blog\s*in\b/g, "login"],
    [/\bsign\s*in\b/g, "login"],
    [/\bsign\s*up\b/g, "signup"],
    [/\breg(ie|i)?ster\b/g, "register"],
    [/\bresister\b/g, "register"],
    [/\bbuy\s*slash\s*rent\b/g, "buy or rent"],
    [/\bby\s+or\s+rent\b/g, "buy or rent"],
    [/\bbye\s+or\s+rent\b/g, "buy or rent"],
    [/\bcell\s+page\b/g, "sell page"],
    [/\bshopping\s+card\b/g, "shopping cart"],
  ];

  phraseReplacements.forEach(([pattern, replacement]) => {
    normalized = normalized.replace(pattern, replacement);
  });
  return normalized;
}

function getVoiceErrorText(language = getGlobalLanguage(), error = "") {
  const messages = {
    en: {
      "not-allowed": "Microphone permission is blocked. Allow microphone access and try again.",
      "service-not-allowed": "Speech recognition is blocked in this browser. Allow access and try again.",
      network: "Speech recognition network error. Check your internet connection and try again.",
      "language-not-supported": "This browser may not support voice input for the selected language.",
      aborted: "Voice input was stopped. Please try again.",
      default: `Voice input error: ${error}`,
    },
    te: {
      "not-allowed": "మైక్రోఫోన్ అనుమతి నిలిపివేయబడింది. అనుమతి ఇచ్చి మళ్లీ ప్రయత్నించండి.",
      "service-not-allowed": "ఈ browser లో speech recognition నిలిపివేయబడింది.",
      network: "Speech recognition network error. Internet connection చూసి మళ్లీ ప్రయత్నించండి.",
      "language-not-supported": "ఈ browser ఎంచుకున్న భాషలో voice input support చేయకపోవచ్చు.",
      aborted: "Voice input ఆగిపోయింది. మళ్లీ ప్రయత్నించండి.",
      default: `Voice input error: ${error}`,
    },
    hi: {
      "not-allowed": "Microphone permission बंद है. Permission allow करके फिर कोशिश करें.",
      "service-not-allowed": "इस browser में speech recognition block है.",
      network: "Speech recognition network error. Internet connection check करें.",
      "language-not-supported": "यह browser चुनी हुई भाषा में voice input support नहीं कर सकता.",
      aborted: "Voice input रुक गया. फिर कोशिश करें.",
      default: `Voice input error: ${error}`,
    },
  };
  messages.ta = {
    "not-allowed": "Microphone permission தடுக்கப்பட்டுள்ளது. அனுமதி கொடுத்து மீண்டும் முயற்சிக்கவும்.",
    "service-not-allowed": "இந்த browser speech recognition-ஐ தடுக்கிறது.",
    network: "Speech recognition network error. Internet connection சரிபார்க்கவும்.",
    "language-not-supported": "இந்த browser தேர்ந்த மொழியில் voice input support செய்யாமல் இருக்கலாம்.",
    aborted: "Voice input நிறுத்தப்பட்டது. மீண்டும் முயற்சிக்கவும்.",
    default: `Voice input error: ${error}`,
  };
  messages.kn = {
    "not-allowed": "Microphone permission ತಡೆಯಲಾಗಿದೆ. ಅನುಮತಿ ನೀಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    "service-not-allowed": "ಈ browser speech recognition ಅನ್ನು ತಡೆಯುತ್ತಿದೆ.",
    network: "Speech recognition network error. Internet connection ಪರಿಶೀಲಿಸಿ.",
    "language-not-supported": "ಈ browser ಆಯ್ದ ಭಾಷೆಯಲ್ಲಿ voice input support ಮಾಡದೇ ಇರಬಹುದು.",
    aborted: "Voice input ನಿಂತಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    default: `Voice input error: ${error}`,
  };
  messages.ml = {
    "not-allowed": "Microphone permission തടഞ്ഞിരിക്കുന്നു. അനുമതി നൽകി വീണ്ടും ശ്രമിക്കുക.",
    "service-not-allowed": "ഈ browser speech recognition തടയുന്നു.",
    network: "Speech recognition network error. Internet connection പരിശോധിക്കുക.",
    "language-not-supported": "ഈ browser തിരഞ്ഞെടുത്ത ഭാഷയിൽ voice input support ചെയ്യണമെന്നില്ല.",
    aborted: "Voice input നിർത്തി. വീണ്ടും ശ്രമിക്കുക.",
    default: `Voice input error: ${error}`,
  };
  const pack = messages[language] || messages.en;
  return pack[error] || pack.default;
}

function startRecognitionSafely(recognition, resultId, language = getGlobalLanguage()) {
  configureRecognition(recognition, language);
  try {
    recognition.start();
    return true;
  } catch (err) {
    if (err?.name === "InvalidStateError") {
      try {
        recognition.abort();
      } catch {
        // Ignore abort failures; recognition may already be idle.
      }
      setTimeout(() => {
        try {
          configureRecognition(recognition, language);
          recognition.start();
        } catch (retryErr) {
          setResult(resultId, getVoiceErrorText(language, retryErr?.message || retryErr?.name || "start"), false);
        }
      }, 250);
      return true;
    }
    setResult(resultId, getVoiceErrorText(language, err?.message || err?.name || "start"), false);
    return false;
  }
}

function speakThenListen({ prompt, language, recognition, resultId, listeningMessage }) {
  const utterance = speakText(prompt, language);
  let listeningStarted = false;
  const listen = () => {
    if (listeningStarted) return;
    listeningStarted = true;
    setResult(resultId, listeningMessage || getVoiceText(language, "listening"));
    startRecognitionSafely(recognition, resultId, language);
  };

  if (utterance) {
    utterance.addEventListener("end", listen, { once: true });
    utterance.addEventListener("error", listen, { once: true });
  } else {
    listen();
  }
}

function getWelcomeMessage(language = "en") {
  const messages = {
    en: "Welcome to the voice-enabled bookstore. Please say where you want to go. You can say register page, login page, search books in catalog, cart page, home, buy or rent page, or sell page.",
    hi: "वॉइस बुक स्टोर में आपका स्वागत है। आप रजिस्टर कर सकते हैं, लॉगिन कर सकते हैं, कैटलॉग देख सकते हैं, किताब जोड़ सकते हैं, किताब खरीद या किराए पर ले सकते हैं, किताब बेच सकते हैं, और लॉगआउट कर सकते हैं।",
    te: "వాయిస్ బుక్ స్టోర్‌కు స్వాగతం. మీరు నమోదు చేసుకోవచ్చు, లాగిన్ అవ్వచ్చు, కాటలాగ్ చూడవచ్చు, పుస్తకం జోడించవచ్చు, పుస్తకం కొనవచ్చు లేదా అద్దెకు తీసుకోవచ్చు, పుస్తకం అమ్మవచ్చు, మరియు లాగౌట్ చేయవచ్చు.",
    ta: "வாய்ஸ் புத்தகக் கடைக்கு வரவேற்கிறோம். நீங்கள் பதிவு செய்யலாம், உள்நுழையலாம், பட்டியலை பார்க்கலாம், புத்தகம் சேர்க்கலாம், புத்தகம் வாங்கலாம் அல்லது வாடகைக்கு எடுக்கலாம், புத்தகம் விற்கலாம், மேலும் வெளியேறலாம்.",
    kn: "ವಾಯ್ಸ್ ಪುಸ್ತಕ ಮಳಿಗೆಗೆ ಸ್ವಾಗತ. ನೀವು ನೋಂದಣಿ ಮಾಡಬಹುದು, ಲಾಗಿನ್ ಮಾಡಬಹುದು, ಕ್ಯಾಟಲಾಗ್ ನೋಡಬಹುದು, ಪುಸ್ತಕ ಸೇರಿಸಬಹುದು, ಪುಸ್ತಕ ಖರೀದಿಸಬಹುದು ಅಥವಾ ಬಾಡಿಗೆಗೆ ತೆಗೆದುಕೊಳ್ಳಬಹುದು, ಪುಸ್ತಕ ಮಾರಾಟ ಮಾಡಬಹುದು, ಮತ್ತು ಲಾಗೌಟ್ ಮಾಡಬಹುದು.",
    ml: "വോയ്സ് പുസ്തകശാലയിലേക്ക് സ്വാഗതം. നിങ്ങൾക്ക് രജിസ്റ്റർ ചെയ്യാം, ലോഗിൻ ചെയ്യാം, കാറ്റലോഗ് കാണാം, പുസ്തകം ചേർക്കാം, പുസ്തകം വാങ്ങാം അല്ലെങ്കിൽ വാടകയ്ക്ക് എടുക്കാം, പുസ്തകം വിൽക്കാം, കൂടാതെ ലോഗൗട്ട് ചെയ്യാം.",
  };
  return messages[language] || messages.en;
}

function getWelcomeListeningMessage(language = "en") {
  const messages = {
    en: "Listening... say a page name.",
  };
  return messages[language] || messages.en;
}

function resolveVoiceDestination(transcriptInput = "") {
  const transcripts = (Array.isArray(transcriptInput) ? transcriptInput : [transcriptInput]).filter(Boolean);
  const candidates = [...new Set(
    transcripts
      .flatMap((text) => [
        text.toLowerCase().replace(/[^\w\s/]/g, " ").replace(/\s+/g, " ").trim(),
        normalizeIndianEnglishCommandText(text),
      ])
      .filter(Boolean)
  )];
  if (!candidates.length) return null;

  const routes = [
    {
      path: "/register",
      buttonId: "registerVoiceInputBtn",
      patterns: ["register", "register page", "signup", "sign up", "registration"],
    },
    {
      path: "/login",
      buttonId: "loginVoiceBtn",
      patterns: ["login", "login page", "log in", "sign in"],
    },
    {
      path: "/catalog",
      buttonId: "voiceSearchBtn",
      patterns: ["catalog", "catalog page", "search books", "search books in catalog", "search catalog", "browse catalog"],
    },
    {
      path: "/cart",
      buttonId: null,
      patterns: ["cart", "cart page", "shopping cart"],
    },
    {
      path: "/buy-rent",
      buttonId: "txnVoiceBtn",
      patterns: ["buy", "rent", "buy page", "rent page", "buy rent", "buy or rent", "buy or rent page", "buy slash rent"],
    },
    {
      path: "/sell",
      buttonId: "sellVoiceBtn",
      patterns: ["sell", "sell page", "selling page"],
    },
    {
      path: "/",
      buttonId: null,
      patterns: ["home", "home page"],
    },
  ];

  return routes.find((route) => candidates.some((text) => route.patterns.some((pattern) => text.includes(pattern)))) || null;
}

function speakText(message, language = getGlobalLanguage()) {
  if (!("speechSynthesis" in window) || !message) return null;

  window.speechSynthesis.cancel();
  window.speechSynthesis.resume();
  const selectedVoice = getSpeechVoice(language);
  const shouldFallbackToEnglish = !selectedVoice && ["hi", "te", "ta", "kn", "ml"].includes(language);
  const spokenMessage =
    shouldFallbackToEnglish || hasCorruptedSpeechText(message)
      ? getSpeechFallbackMessage(language) || message
      : message;
  const utterance = new SpeechSynthesisUtterance(spokenMessage);
  const voice = selectedVoice;
  utterance.lang = shouldFallbackToEnglish ? "en-IN" : getSpeechLocale(language);
  if (voice) utterance.voice = voice;
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  activeUtterance = utterance;
  utterance.addEventListener("end", () => {
    if (activeUtterance === utterance) activeUtterance = null;
  });
  utterance.addEventListener("error", () => {
    if (activeUtterance === utterance) activeUtterance = null;
  });
  window.speechSynthesis.speak(utterance);
  return utterance;
}

function setupWelcomeVoiceGuide() {
  const isHomePage = document.body.classList.contains("home-page");
  if (!isHomePage) return;
  const voiceLanguageEl = document.getElementById("homeVoiceLanguage");
  const startGuideBtn = document.getElementById("startHomeVoiceBtn");
  const playGuideBtn = document.getElementById("playHomeGuideBtn");
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = SpeechRecognition ? new SpeechRecognition() : null;

  const guideAlreadyPlayed = sessionStorage.getItem("home_voice_guide_played");
  const selectedLanguage = getGlobalLanguage();
  if (voiceLanguageEl) {
    voiceLanguageEl.value = selectedLanguage;
    voiceLanguageEl.addEventListener("change", () => {
      setGlobalLanguage(voiceLanguageEl.value || "en");
    });
  }

  if (recognition) {
    configureRecognition(recognition, selectedLanguage);
  }

  const startWelcomeListening = (language) => {
    if (!recognition) {
      setResult("homeVoiceResult", getVoiceText(language, "voice_unsupported"), false);
      speakText(getWelcomeMessage(language), language);
      return;
    }

    configureRecognition(recognition, language);
    setResult("homeVoiceResult", getWelcomeListeningMessage(language));
    speakThenListen({
      prompt: getWelcomeMessage(language),
      language,
      recognition,
      resultId: "homeVoiceResult",
      listeningMessage: getWelcomeListeningMessage(language),
    });
  };

  window.addEventListener("load", () => {
    if (guideAlreadyPlayed !== "true") {
      setTimeout(() => {
        startWelcomeListening(selectedLanguage);
        sessionStorage.setItem("home_voice_guide_played", "true");
      }, 700);
    }
  });

  if (startGuideBtn && voiceLanguageEl) {
    startGuideBtn.addEventListener("click", () => {
      const language = voiceLanguageEl.value || "en";
      setGlobalLanguage(language);
      startWelcomeListening(language);
    });
  }

  if (playGuideBtn && voiceLanguageEl) {
    playGuideBtn.addEventListener("click", () => {
      const language = voiceLanguageEl.value || "en";
      setGlobalLanguage(language);
      speakText(getWelcomeMessage(language), language);
      setResult("homeVoiceResult", getWelcomeMessage(language));
    });
  }

  if (!recognition) return;

  recognition.addEventListener("result", (event) => {
    const transcripts = getRecognitionTranscripts(event);
    const transcript = transcripts[0] || "";
    const destination = resolveVoiceDestination(transcripts);

    if (!destination) {
      setResult("homeVoiceResult", `Heard: ${transcript || "unknown"}. Say a valid page name.`, false);
      speakText('I did not understand the page name. Please say register page, login page, search books in catalog, cart page, home, buy or rent page, or sell page.', getGlobalLanguage());
      setTimeout(() => {
        startWelcomeListening(getGlobalLanguage());
      }, 350);
      return;
    }

    if (destination.path === "/") {
      setResult("homeVoiceResult", "You are already on the home page.");
      speakText("You are already on the home page.", getGlobalLanguage());
      return;
    }

    setResult("homeVoiceResult", `Redirecting to ${destination.path}.`);
    if (destination.buttonId) {
      queueVoiceAutoStart(destination.buttonId);
    }
    window.location.href = destination.path;
  });

  recognition.addEventListener("error", (event) => {
    if (event.error === "no-speech") {
      setResult("homeVoiceResult", getVoiceText(getGlobalLanguage(), "no_speech_retry"), false);
      setTimeout(() => {
        startWelcomeListening(getGlobalLanguage());
      }, 350);
      return;
    }
    setResult("homeVoiceResult", getVoiceErrorText(getGlobalLanguage(), event.error), false);
  });
}

async function loadBooks(query = "", category = "") {
  if (!booksEl) return;
  const language = getCatalogSelectedLanguage();

  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (category) params.set("category", category);

  try {
    setResult("catalogResult", getCatalogText(language, "loading"));
    const queryString = params.toString();
    const res = await fetch(queryString ? `/books?${queryString}` : "/books");
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.detail || "Unable to load catalog");
    }

    currentCatalogBooks = data;
    booksEl.innerHTML = data.length ? data.map(cardHtml).join("") : `<p>${getCatalogText(language, "no_books")}</p>`;
    booksEl.querySelectorAll(".add-to-cart-btn").forEach((button) => {
      button.textContent = getPageText(language).add_to_cart;
    });
    setResult("catalogResult", getCatalogText(language, "showing", data.length));
  } catch (err) {
    currentCatalogBooks = [];
    booksEl.innerHTML = "";
    setResult("catalogResult", err.message || "Unable to load catalog", false);
  }
}

function cartItemHtml(item) {
  const quantity = item.quantity || 1;
  const total = Number(item.price_buy || 0) * quantity;
  return `<article class="card"><strong>${item.title}</strong><br/>Author: ${item.author}<br/>Buy: Rs ${item.price_buy} | Rent: Rs ${item.price_rent} | ${getPageText().cart_qty}: ${quantity}<br/>${getPageText().cart_total}: Rs ${total}<div class="card-actions"><button class="btn ghost remove-cart-btn" type="button" data-book-id="${item.id}">${getPageText().remove_from_cart}</button></div></article>`;
}

function renderCartPage() {
  const cartItemsEl = document.getElementById("cartItems");
  if (!cartItemsEl) return;

  const items = getCartItems();
  if (!items.length) {
    cartItemsEl.innerHTML = `<p>${getPageText().cart_empty}</p>`;
    return;
  }

  cartItemsEl.innerHTML = items.map(cartItemHtml).join("");
}

function getCartVoicePrompt(language = getGlobalLanguage()) {
  const prompts = {
    en: "Say remove book, clear cart, or proceed to buy rent.",
    hi: "Boliyé remove book, clear cart, ya proceed to buy rent.",
  };
  return prompts[language] || prompts.en;
}

function resolveCartVoiceCommand(transcripts = [], cartItems = []) {
  const candidates = [...new Set(
    transcripts
      .flatMap((text) => [text, normalizeIndianEnglishCommandText(text)])
      .map((text) => (text || "").toLowerCase().trim())
      .filter(Boolean)
  )];
  if (!candidates.length) return null;

  const getBookIdFromText = (text) => {
    const idMatch = text.match(/\b(?:book|id)\s*(\d+)\b/);
    if (idMatch) {
      const id = Number(idMatch[1]);
      if (Number.isFinite(id) && cartItems.some((item) => Number(item.id) === id)) return id;
    }

    const spokenNumber = Number(cleanSpokenNumber(text));
    if (Number.isFinite(spokenNumber) && cartItems.some((item) => Number(item.id) === spokenNumber)) {
      return spokenNumber;
    }

    if (/\b(first|1st|one)\b/.test(text) && cartItems[0]) return Number(cartItems[0].id);
    if (/\b(second|2nd|two)\b/.test(text) && cartItems[1]) return Number(cartItems[1].id);
    if (/\b(third|3rd|three)\b/.test(text) && cartItems[2]) return Number(cartItems[2].id);

    return null;
  };

  for (const text of candidates) {
    if (/\b(clear|empty)\b/.test(text) && /\bcart\b/.test(text)) {
      return { type: "clear", bookId: null, transcript: text };
    }

    if (/\b(remove|delete|drop)\b/.test(text)) {
      const selectedBookId = getSelectedCartBookId();
      const fallbackBookId = cartItems[0] ? Number(cartItems[0].id) : null;
      return {
        type: "remove",
        bookId: getBookIdFromText(text) || Number(selectedBookId) || fallbackBookId,
        transcript: text,
      };
    }

    if (/\b(proceed|checkout|check out|buy|rent|purchase|pay)\b/.test(text)) {
      const selectedBookId = getSelectedCartBookId();
      const fallbackBookId = cartItems[0] ? Number(cartItems[0].id) : null;
      return {
        type: "proceed",
        bookId: getBookIdFromText(text) || Number(selectedBookId) || fallbackBookId,
        transcript: text,
      };
    }
  }

  return null;
}

async function postTransaction(payload) {
  const res = await fetch("/transactions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Transaction failed");
  return data;
}

function cleanSpokenEmail(emailText = "") {
  return emailText
    .toLowerCase()
    .replace(/^(?:my\s+)?(?:email|mail|email\s+address)(?:\s+(?:is|id|address))?\s+/i, "")
    .replace(/\s+at\s+/g, "@")
    .replace(/\s+dot\s+/g, ".")
    .replace(/\s+underscore\s+/g, "_")
    .replace(/\s+dash\s+/g, "-")
    .replace(/\s+hyphen\s+/g, "-")
    .replace(/\s+/g, "")
    .replace(/,+$/g, "");
}

function cleanSpokenName(nameText = "") {
  return nameText
    .trim()
    .replace(/^(?:my\s+)?name\s+is\s+/i, "")
    .replace(/^i\s+am\s+/i, "")
    .replace(/^i'm\s+/i, "")
    .replace(/^(?:my\s+)?name\s+/i, "")
    .replace(/[,.]+$/g, "")
    .trim();
}

function parseRegisterVoiceDetails(transcript) {
  const normalized = transcript.trim().replace(/\s+/g, " ");
  const emailMatch = normalized.match(/(?:email|mail|gmail)(?:\s+(?:is|id|address))?\s+(.+)$/i);
  const nameMatch = normalized.match(/(?:my name is|name is|i am|i'm|name)\s+(.+?)(?:\s+(?:and\s+)?(?:my\s+)?(?:email|mail|gmail)\b|$)/i);

  return {
    name: nameMatch?.[1] ? cleanSpokenName(nameMatch[1]) : "",
    email: emailMatch?.[1] ? cleanSpokenEmail(emailMatch[1]) : "",
  };
}

function cleanSpokenNumber(numberText = "") {
  const normalizedNumberText = numberText
    .toLowerCase()
    .replace(/\b(?:user|book|stock|count|price|buy|rent|number|no)\b/g, " ")
    .replace(/\b(?:id|i\s*d|i'd|is|was|equals|equal|to|for|my|the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const digitNumber = normalizedNumberText.match(/\d+(?:\.\d+)?/)?.[0];
  if (digitNumber) return digitNumber;

  const words = {
    zero: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
    hundred: 100,
  };
  const tokens = normalizedNumberText.split(/[\s-]+/).filter(Boolean);
  const digitWordTokens = tokens.filter((token) => Number.isInteger(words[token]) && words[token] >= 0 && words[token] <= 9);
  if (digitWordTokens.length > 1 && digitWordTokens.length === tokens.length) {
    return digitWordTokens.map((token) => words[token]).join("");
  }

  let total = 0;
  let matched = false;

  tokens.forEach((token) => {
    if (token === "hundred" && total > 0) {
      total *= 100;
      matched = true;
    } else if (Number.isFinite(words[token]) && token !== "hundred") {
      total += words[token];
      matched = true;
    }
  });

  return matched ? String(total) : "";
}

function cleanSpokenAction(actionText = "") {
  return actionText.toLowerCase().includes("rent") ? "rent" : "buy";
}

function cleanSpokenCategory(categoryText = "") {
  const text = categoryText.toLowerCase();
  if (text.includes("academic")) return "academic";
  if (text.includes("comic")) return "comics";
  if (text.includes("novel")) return "novels";
  return "general";
}

function setupVoiceFieldSequence({
  buttonId,
  resultId,
  buttonIdleText,
  buttonRunningText,
  steps,
  doneMessage,
  doneMessageKey,
  submitFormId,
  autoSubmit = false,
  resumeFromFirstIncomplete = false,
}) {
  const button = document.getElementById(buttonId);
  if (!button || !steps?.length) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = SpeechRecognition ? new SpeechRecognition() : null;
  let currentStepIndex = 0;
  let receivedResult = false;
  let shouldRepeatCurrentStep = false;
  let waitingForNoSpeechRetry = false;
  let noSpeechRetryCount = 0;
  const maxNoSpeechRetries = 2;

  if (recognition) {
    configureRecognition(recognition);
  }

  const finish = () => {
    const language = getGlobalLanguage();
    const message = doneMessageKey ? getVoiceText(language, doneMessageKey) : doneMessage || getVoiceText(language, "completed");
    setResult(resultId, message);
    speakText(message, language);
    button.disabled = false;
    button.textContent = buttonIdleText;
    applyPageLanguage(language);
    currentStepIndex = 0;

    if (autoSubmit && submitFormId) {
      setTimeout(() => {
        document.getElementById(submitFormId)?.requestSubmit();
      }, 250);
    }
  };

  const askCurrentStep = () => {
    const step = steps[currentStepIndex];
    if (!step) {
      finish();
      return;
    }

    const language = getGlobalLanguage();
    const prompt = step.promptKey ? getVoiceText(language, step.promptKey) : step.prompt;
    const listening = step.listeningKey ? getVoiceText(language, step.listeningKey) : step.listening;
    configureRecognition(recognition, language);
    setResult(resultId, step.status || prompt);
    receivedResult = false;
    waitingForNoSpeechRetry = false;
    speakThenListen({
      prompt,
      language,
      recognition,
      resultId,
      listeningMessage: listening || getVoiceText(language, "listening"),
    });
  };

  const findFirstIncompleteStepIndex = () => {
    const incompleteIndex = steps.findIndex((step) => {
      const el = document.getElementById(step.elementId);
      if (!el) return false;
      return !String(el.value ?? "").trim();
    });
    return incompleteIndex >= 0 ? incompleteIndex : 0;
  };

  button.addEventListener("click", () => {
    if (!recognition) {
      const language = getGlobalLanguage();
      const firstPrompt = steps[0].promptKey ? getVoiceText(language, steps[0].promptKey) : steps[0].prompt;
      setResult(resultId, getVoiceText(language, "voice_unsupported"), false);
      speakText(firstPrompt, language);
      return;
    }

    currentStepIndex = resumeFromFirstIncomplete ? findFirstIncompleteStepIndex() : 0;
    noSpeechRetryCount = 0;
    shouldRepeatCurrentStep = false;
    waitingForNoSpeechRetry = false;
    button.disabled = true;
    button.textContent = getVoiceText(getGlobalLanguage(), "listening");
    askCurrentStep();
  });

  if (!recognition) return;

  recognition.addEventListener("result", (event) => {
    const transcript = event.results[0][0].transcript.trim();
    receivedResult = true;
    const step = steps[currentStepIndex];
    const value = step.clean ? step.clean(transcript) : transcript;
    const el = document.getElementById(step.elementId);
    if (step.clean && !value) {
      setResult(resultId, getVoiceText(getGlobalLanguage(), "clean_failed", transcript), false);
      shouldRepeatCurrentStep = true;
      return;
    }

    if (el) el.value = value;
    if (step.afterFill) step.afterFill(value, transcript);
    setResult(resultId, getVoiceText(getGlobalLanguage(), "value_entered", `${step.label || "Value"}: ${value}`));
    currentStepIndex += 1;
    noSpeechRetryCount = 0;
  });

  recognition.addEventListener("error", (event) => {
    if (event.error === "no-speech" && button.disabled && noSpeechRetryCount < maxNoSpeechRetries) {
      noSpeechRetryCount += 1;
      waitingForNoSpeechRetry = true;
      setResult(resultId, getVoiceText(getGlobalLanguage(), "no_speech_retry"), false);
      return;
    }

    setResult(resultId, getVoiceErrorText(getGlobalLanguage(), event.error), false);
    button.disabled = false;
    button.textContent = buttonIdleText;
    applyPageLanguage(getGlobalLanguage());
  });

  recognition.addEventListener("end", () => {
    if (button.disabled && waitingForNoSpeechRetry) {
      setTimeout(askCurrentStep, 300);
    } else if (button.disabled && shouldRepeatCurrentStep) {
      shouldRepeatCurrentStep = false;
      setTimeout(askCurrentStep, 300);
    } else if (button.disabled && receivedResult) {
      setTimeout(askCurrentStep, 300);
    } else if (button.disabled) {
      button.disabled = false;
      button.textContent = buttonIdleText;
      setResult(resultId, getVoiceText(getGlobalLanguage(), "no_speech_stop"), false);
      applyPageLanguage(getGlobalLanguage());
    }
  });
}

function setupRegisterVoiceInput(voiceInputBtn, nameEl, emailEl) {
  if (!voiceInputBtn || !nameEl || !emailEl) return;

  setupVoiceFieldSequence({
    buttonId: voiceInputBtn.id,
    resultId: "registerVoiceResult",
    buttonIdleText: getPageText(getGlobalLanguage()).start_voice_register,
    doneMessageKey: "name_email_done",
    submitFormId: "userForm",
    autoSubmit: true,
    steps: [
      {
        promptKey: "name_prompt",
        listeningKey: "name_listening",
        label: getPageText(getGlobalLanguage()).name_placeholder,
        elementId: nameEl.id,
        clean: cleanSpokenName,
      },
      {
        promptKey: "email_prompt",
        listeningKey: "email_listening",
        label: getPageText(getGlobalLanguage()).email_placeholder,
        elementId: emailEl.id,
        clean: cleanSpokenEmail,
      },
    ],
  });
}

function setupRegisterPage() {
  const form = document.getElementById("userForm");
  const promptBtn = document.getElementById("registerVoicePromptBtn");
  const voiceInputBtn = document.getElementById("registerVoiceInputBtn");
  const nameEl = document.getElementById("userName");
  const emailEl = document.getElementById("userEmail");
  const userLangEl = document.getElementById("userLang");
  if (!form) return;
  if (userLangEl) {
    userLangEl.value = getGlobalLanguage();
    userLangEl.addEventListener("change", () => {
      setGlobalLanguage(userLangEl.value || "en");
      setupLogoutLinks();
    });
  }
  const registerPrompt = getVoiceText(getGlobalLanguage(), "name_prompt");

  window.addEventListener("load", () => {
    setTimeout(() => speakText(getVoiceText(getGlobalLanguage(), "name_prompt"), getGlobalLanguage()), 700);
  });

  if (promptBtn) {
    promptBtn.addEventListener("click", () => {
      const language = getGlobalLanguage();
      const utterance = speakText(getVoiceText(language, "name_prompt"), language);
      setResult(
        "registerVoiceResult",
        utterance ? getVoiceText(language, "speaking") : getVoiceText(language, "voice_output_unsupported"),
        Boolean(utterance)
      );
    });
  }

  setupRegisterVoiceInput(voiceInputBtn, nameEl, emailEl, registerPrompt);
  triggerQueuedVoiceFlow("registerVoiceInputBtn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: document.getElementById("userName").value.trim(),
        email: document.getElementById("userEmail").value.trim(),
        preferred_language: document.getElementById("userLang").value,
      };

      const res = await fetch("/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "User create failed");
      setResult("userResult", `Created user ${data.name} (ID: ${data.id})`);
      localStorage.setItem("logged_in_user", JSON.stringify(data));
      setupLogoutLinks();
      form.reset();
      setTimeout(() => {
        window.location.href = "/login";
      }, 700);
    } catch (err) {
      setResult("userResult", err.message, false);
    }
  });
}

function setupLoginPage() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  window.addEventListener("load", () => {
    setTimeout(() => speakText(getVoiceText(getGlobalLanguage(), "email_prompt"), getGlobalLanguage()), 700);
  });

  setupVoiceFieldSequence({
    buttonId: "loginVoiceBtn",
    resultId: "loginVoiceResult",
    buttonIdleText: "Start Voice Login",
    buttonRunningText: "Voice Login Running...",
    doneMessageKey: "login_done",
    submitFormId: "loginForm",
    autoSubmit: true,
    steps: [
      {
        promptKey: "email_prompt",
        listeningKey: "email_listening",
        label: "Email",
        elementId: "loginEmail",
        clean: cleanSpokenEmail,
      },
    ],
  });
  triggerQueuedVoiceFlow("loginVoiceBtn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const email = document.getElementById("loginEmail").value.trim().toLowerCase();
      const res = await fetch("/users");
      const users = await res.json();
      if (!res.ok) throw new Error("Unable to load users");

      const user = users.find((entry) => entry.email.toLowerCase() === email);
      if (!user) throw new Error("No user found with that email");

      localStorage.setItem("logged_in_user", JSON.stringify(user));
      setResult("loginResult", `Logged in as ${user.name} (ID: ${user.id})`);
      setupLogoutLinks();
      form.reset();
      setTimeout(() => {
        window.location.href = "/catalog";
      }, 700);
    } catch (err) {
      setResult("loginResult", err.message, false);
    }
  });
}

function setupLogoutMessage() {
  const params = new URLSearchParams(window.location.search);
  const logoutName = params.get("logout");
  if (!logoutName) return;

  const target =
    document.getElementById("loginResult") ||
    document.getElementById("userResult") ||
    document.getElementById("catalogResult");

  if (target?.id) {
    setResult(target.id, `${logoutName} logged out successfully.`);
  }

  params.delete("logout");
  const nextQuery = params.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
  window.history.replaceState({}, "", nextUrl);
}

function setupCatalogPage() {
  const form = document.getElementById("searchForm");
  const categoryEl = document.getElementById("searchCategory");
  const searchTextEl = document.getElementById("searchText");
  const voiceBtn = document.getElementById("voiceSearchBtn");
  const voiceLanguageEl = document.getElementById("voiceLanguage");
  const voiceOutputEnabledEl = document.getElementById("voiceOutputEnabled");
  if (voiceLanguageEl) {
    voiceLanguageEl.value = getGlobalLanguage();
    voiceLanguageEl.addEventListener("change", () => {
      setGlobalLanguage(voiceLanguageEl.value || "en");
    });
  }

  if (form && categoryEl && searchTextEl) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await loadBooks(searchTextEl.value.trim(), categoryEl.value);
    });
  }

  if (booksEl) {
    booksEl.addEventListener("click", (event) => {
      const button = event.target.closest(".add-to-cart-btn");
      if (!button) return;

      const bookId = Number(button.dataset.bookId);
      const selectedBook = currentCatalogBooks.find((book) => Number(book.id) === bookId);
      if (!selectedBook) {
        setResult("catalogResult", "Unable to add this book to cart.", false);
        return;
      }

      addBookToCart(selectedBook);
      setSelectedCartBook(selectedBook.id);
      setResult("catalogResult", getPageText().added_to_cart);
      setTimeout(() => {
        window.location.href = "/cart";
      }, 500);
    });
  }

  if (voiceBtn && voiceLanguageEl) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      voiceBtn.disabled = true;
      setResult("voiceResult", getCatalogText(getCatalogSelectedLanguage(), "voice_unsupported"), false);
    } else {
      const recognition = new SpeechRecognition();
      configureRecognition(recognition);
      let catalogNoSpeechRetries = 0;

      voiceBtn.addEventListener("click", () => {
        const language = getGlobalLanguage();
        voiceLanguageEl.value = language;
        configureRecognition(recognition, language);
        voiceBtn.disabled = true;
        voiceBtn.textContent = getVoiceText(language, "listening");
        setGlobalLanguage(language);
        setResult("voiceResult", getVoiceText(language, "catalog_starting"));
        catalogNoSpeechRetries = 0;
        speakThenListen({
          prompt: getVoiceText(language, "catalog_prompt"),
          language,
          recognition,
          resultId: "voiceResult",
          listeningMessage: getCatalogText(language, "listening"),
        });
      });

      recognition.addEventListener("result", async (event) => {
        const transcripts = getRecognitionTranscripts(event);
        const firstHeardTranscript = transcripts[0] || "";
        const commandCandidates = [...new Set(
          transcripts
            .flatMap((text) => [text, normalizeIndianEnglishCommandText(text)])
            .filter(Boolean)
        )].slice(0, 5);
        searchTextEl.value = firstHeardTranscript;
        setResult("voiceResult", getCatalogText(voiceLanguageEl.value, "processing", firstHeardTranscript));

        try {
          let data = null;
          let resolvedInput = firstHeardTranscript;
          let failureMessage = "";

          for (const commandText of commandCandidates) {
            const res = await fetch("/voice/command", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                user_id: getLoggedInUserId(),
                language: voiceLanguageEl.value,
                command_text: commandText,
              }),
            });
            const responseData = await res.json();
            if (!res.ok) {
              failureMessage = responseData?.detail || getCatalogText(voiceLanguageEl.value, "voice_failed");
              continue;
            }

            data = responseData;
            resolvedInput = commandText;
            if ((responseData.result_count || 0) > 0 || responseData.matched_book_title || responseData.intent === "recommend") {
              break;
            }
          }

          if (!data) throw new Error(failureMessage || getCatalogText(voiceLanguageEl.value, "voice_failed"));

          searchTextEl.value = data.matched_book_title || data.normalized_query || resolvedInput;
          await loadBooks(searchTextEl.value.trim(), categoryEl.value);
          setResult("voiceResult", data.message || getCatalogText(voiceLanguageEl.value, "processing", firstHeardTranscript));
          if (voiceOutputEnabledEl?.checked) {
            speakText(data.message || `Heard: ${firstHeardTranscript}`, voiceLanguageEl.value);
          }
        } catch (err) {
          setResult("voiceResult", err.message || getCatalogText(voiceLanguageEl.value, "voice_failed"), false);
          if (voiceOutputEnabledEl?.checked) {
            speakText(err.message || getCatalogText(voiceLanguageEl.value, "voice_failed"), voiceLanguageEl.value);
          }
        }
      });

      recognition.addEventListener("error", (event) => {
        const language = getGlobalLanguage();
        if (event.error === "no-speech" && catalogNoSpeechRetries < 2) {
          catalogNoSpeechRetries += 1;
          setResult("voiceResult", getVoiceText(language, "no_speech_retry"), false);
          setTimeout(() => {
            speakThenListen({
              prompt: getVoiceText(language, "catalog_prompt"),
              language,
              recognition,
              resultId: "voiceResult",
              listeningMessage: getCatalogText(language, "listening"),
            });
          }, 350);
          return;
        }

        setResult("voiceResult", getVoiceErrorText(language, event.error), false);
        if (voiceOutputEnabledEl?.checked) {
          speakText(getVoiceErrorText(language, event.error), language);
        }
      });

      recognition.addEventListener("end", () => {
        voiceBtn.disabled = false;
        applyPageLanguage(getGlobalLanguage());
      });
    }
  }

  triggerQueuedVoiceFlow("voiceSearchBtn");

  if (form && categoryEl && searchTextEl) {
    loadBooks();
  }
}

function setupCartPage() {
  const cartItemsEl = document.getElementById("cartItems");
  const clearCartBtn = document.getElementById("clearCartBtn");
  const proceedBtn = document.getElementById("proceedToBuyRentBtn");
  const cartVoiceBtn = document.getElementById("cartVoiceBtn");
  if (!cartItemsEl) return;

  const updateCartView = (message = "") => {
    renderCartPage();
    if (message) setResult("cartResult", message);
  };

  updateCartView();

  cartItemsEl.addEventListener("click", (event) => {
    const removeBtn = event.target.closest(".remove-cart-btn");
    if (!removeBtn) return;

    const nextItems = removeBookFromCart(removeBtn.dataset.bookId);
    if (!nextItems.length) {
      setResult("cartResult", getPageText().cart_empty, false);
    } else {
      setResult("cartResult", "Book removed from cart.");
    }
    renderCartPage();
  });

  clearCartBtn?.addEventListener("click", () => {
    clearCart();
    renderCartPage();
    setResult("cartResult", "Cart cleared.");
  });

  proceedBtn?.addEventListener("click", () => {
    const items = getCartItems();
    if (!items.length) {
      setResult("cartResult", getPageText().cart_empty, false);
      return;
    }

    setSelectedCartBook(items[0].id);
    window.location.href = "/buy-rent";
  });

  if (!cartVoiceBtn) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    cartVoiceBtn.disabled = true;
    setResult("cartVoiceResult", getVoiceText(getGlobalLanguage(), "voice_unsupported"), false);
    return;
  }

  const recognition = new SpeechRecognition();
  configureRecognition(recognition);

  cartVoiceBtn.addEventListener("click", () => {
    const language = getGlobalLanguage();
    configureRecognition(recognition, language);
    cartVoiceBtn.disabled = true;
    cartVoiceBtn.textContent = getVoiceText(language, "listening");
    speakThenListen({
      prompt: getCartVoicePrompt(language),
      language,
      recognition,
      resultId: "cartVoiceResult",
      listeningMessage: getVoiceText(language, "listening"),
    });
  });

  recognition.addEventListener("result", (event) => {
    const transcripts = getRecognitionTranscripts(event);
    const firstHeardTranscript = transcripts[0] || "";
    const items = getCartItems();

    if (!items.length) {
      setResult("cartVoiceResult", getPageText().cart_empty, false);
      return;
    }

    const command = resolveCartVoiceCommand(transcripts, items);
    if (!command) {
      setResult("cartVoiceResult", `Heard: ${firstHeardTranscript || "unknown"}. Say remove, clear cart, or proceed.`, false);
      return;
    }

    if (command.type === "clear") {
      clearCart();
      renderCartPage();
      setResult("cartResult", "Cart cleared.");
      setResult("cartVoiceResult", "Cart cleared.");
      return;
    }

    if (command.type === "remove") {
      if (!command.bookId) {
        setResult("cartVoiceResult", "No matching book found to remove.", false);
        return;
      }
      const nextItems = removeBookFromCart(command.bookId);
      renderCartPage();
      if (!nextItems.length) {
        setResult("cartResult", getPageText().cart_empty, false);
        setResult("cartVoiceResult", getPageText().cart_empty, false);
      } else {
        setResult("cartResult", `Book ${command.bookId} removed from cart.`);
        setResult("cartVoiceResult", `Removed book ${command.bookId} from cart.`);
      }
      return;
    }

    if (command.type === "proceed") {
      if (!command.bookId) {
        setResult("cartVoiceResult", "No book available to proceed with.", false);
        return;
      }
      setSelectedCartBook(command.bookId);
      queueVoiceAutoStart("txnVoiceBtn");
      setResult("cartVoiceResult", `Proceeding to buy/rent for book ${command.bookId}.`);
      window.location.href = "/buy-rent";
    }
  });

  recognition.addEventListener("error", (event) => {
    setResult("cartVoiceResult", getVoiceErrorText(getGlobalLanguage(), event.error), false);
  });

  recognition.addEventListener("end", () => {
    cartVoiceBtn.disabled = false;
    cartVoiceBtn.textContent = "Start Voice Cart";
  });
}

function setupAddBookPage() {
  const addBookForm = document.getElementById("addBookForm");
  const deleteBookForm = document.getElementById("deleteBookForm");
  const searchTextEl = document.getElementById("searchText");
  const categoryEl = document.getElementById("searchCategory");

  setupVoiceFieldSequence({
    buttonId: "addBookVoiceBtn",
    resultId: "addBookVoiceResult",
    buttonIdleText: "Start Voice Add Book",
    buttonRunningText: "Voice Add Book Running...",
    doneMessageKey: "add_done",
    resumeFromFirstIncomplete: true,
    steps: [
      { promptKey: "book_title_prompt", listeningKey: "book_title_listening", label: "Title", elementId: "bookTitle" },
      { promptKey: "author_prompt", listeningKey: "author_listening", label: "Author", elementId: "bookAuthor" },
      { promptKey: "language_prompt", listeningKey: "language_listening", label: "Language", elementId: "bookLanguage" },
      { promptKey: "category_prompt", listeningKey: "category_listening", label: "Category", elementId: "bookCategory", clean: cleanSpokenCategory },
      { promptKey: "buy_price_prompt", listeningKey: "buy_price_listening", label: "Buy price", elementId: "bookPriceBuy", clean: cleanSpokenNumber },
      { promptKey: "rent_price_prompt", listeningKey: "rent_price_listening", label: "Rent price", elementId: "bookPriceRent", clean: cleanSpokenNumber },
      { promptKey: "stock_prompt", listeningKey: "stock_listening", label: "Stock count", elementId: "bookStockCount", clean: cleanSpokenNumber },
    ],
  });

  setupVoiceFieldSequence({
    buttonId: "deleteBookVoiceBtn",
    resultId: "deleteBookVoiceResult",
    buttonIdleText: "Start Voice Delete",
    buttonRunningText: "Voice Delete Running...",
    doneMessageKey: "delete_done",
    steps: [
      { promptKey: "delete_book_prompt", listeningKey: "book_id_listening", label: "Book ID", elementId: "deleteBookId", clean: cleanSpokenNumber },
    ],
  });

  if (addBookForm) {
    addBookForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const payload = {
          title: document.getElementById("bookTitle").value.trim(),
          author: document.getElementById("bookAuthor").value.trim(),
          language: document.getElementById("bookLanguage").value.trim(),
          category: document.getElementById("bookCategory").value,
          price_buy: Number(document.getElementById("bookPriceBuy").value),
          price_rent: Number(document.getElementById("bookPriceRent").value),
          stock_count: Number(document.getElementById("bookStockCount").value),
        };

        const res = await fetch("/books", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Unable to add book");

        setResult("addBookResult", `Added "${data.title}" to the catalog.`);
        sessionStorage.setItem(LAST_ADDED_BOOK_KEY, String(data.id));
        addBookForm.reset();
        if (searchTextEl && categoryEl) {
          searchTextEl.value = data.title;
          categoryEl.value = data.category;
          await loadBooks(data.title, data.category);
        }
        setTimeout(() => {
          window.location.href = "/sell";
        }, 700);
      } catch (err) {
        setResult("addBookResult", err.message || "Unable to add book", false);
      }
    });
  }

  if (deleteBookForm) {
    deleteBookForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const bookId = Number(document.getElementById("deleteBookId").value);
        const res = await fetch(`/books/${bookId}`, { method: "DELETE" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Unable to delete book");

        setResult("deleteBookResult", data.detail || "Book deleted successfully.");
        deleteBookForm.reset();
      } catch (err) {
        setResult("deleteBookResult", err.message || "Unable to delete book", false);
      }
    });
  }
}

function setupBuyRentPage() {
  const form = document.getElementById("txnForm");
  if (!form) return;
  const txnUserIdEl = document.getElementById("txnUserId");
  const txnBookIdEl = document.getElementById("txnBookId");

  setupVoiceFieldSequence({
    buttonId: "txnVoiceBtn",
    resultId: "txnVoiceResult",
    buttonIdleText: "Start Voice Buy/Rent",
    buttonRunningText: "Voice Buy/Rent Running...",
    doneMessageKey: "txn_done",
    submitFormId: "txnForm",
    autoSubmit: true,
    steps: [
      { promptKey: "user_id_prompt", listeningKey: "user_id_listening", label: "User ID", elementId: "txnUserId", clean: cleanSpokenNumber },
      { promptKey: "book_id_prompt", listeningKey: "book_id_listening", label: "Book ID", elementId: "txnBookId", clean: cleanSpokenNumber },
      { promptKey: "action_prompt", listeningKey: "action_listening", label: "Action", elementId: "txnAction", clean: cleanSpokenAction },
    ],
  });
  triggerQueuedVoiceFlow("txnVoiceBtn");

  const selectedBookId = getSelectedCartBookId();
  const selectedCartBook = selectedBookId ? findCartBook(selectedBookId) : null;
  if (txnUserIdEl && getLoggedInUserId()) txnUserIdEl.value = getLoggedInUserId();
  if (txnBookIdEl && selectedCartBook) txnBookIdEl.value = selectedCartBook.id;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        user_id: Number(document.getElementById("txnUserId").value),
        book_id: Number(document.getElementById("txnBookId").value),
        action: document.getElementById("txnAction").value,
      };

      const data = await postTransaction(payload);
      setResult("txnResult", `Transaction #${data.id} completed. Amount: Rs ${data.amount}`);
      removeBookFromCart(payload.book_id);
      localStorage.removeItem(CART_SELECTION_KEY);
      form.reset();
    } catch (err) {
      setResult("txnResult", err.message, false);
    }
  });
}

function setupSellPage() {
  const form = document.getElementById("sellForm");
  if (!form) return;
  const sellUserIdEl = document.getElementById("sellUserId");
  const sellBookIdEl = document.getElementById("sellBookId");

  const lastAddedBookId = sessionStorage.getItem(LAST_ADDED_BOOK_KEY);
  const loggedInUserId = getLoggedInUserId();
  if (sellUserIdEl && loggedInUserId) sellUserIdEl.value = String(loggedInUserId);
  if (sellBookIdEl && lastAddedBookId) sellBookIdEl.value = lastAddedBookId;

  setupVoiceFieldSequence({
    buttonId: "sellVoiceBtn",
    resultId: "sellVoiceResult",
    buttonIdleText: "Start Voice Sell",
    buttonRunningText: "Voice Sell Running...",
    doneMessageKey: "sell_done",
    submitFormId: "sellForm",
    autoSubmit: true,
    steps: [
      { promptKey: "user_id_prompt", listeningKey: "user_id_listening", label: "User ID", elementId: "sellUserId", clean: cleanSpokenNumber },
      { promptKey: "book_id_prompt", listeningKey: "book_id_listening", label: "Book ID", elementId: "sellBookId", clean: cleanSpokenNumber },
    ],
  });
  triggerQueuedVoiceFlow("sellVoiceBtn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        user_id: Number(document.getElementById("sellUserId").value),
        book_id: Number(document.getElementById("sellBookId").value),
        action: "sell",
      };

      const data = await postTransaction(payload);
      setResult("sellResult", `Sell transaction #${data.id} completed. Amount: Rs ${data.amount}`);
      sessionStorage.removeItem(LAST_ADDED_BOOK_KEY);
      form.reset();
    } catch (err) {
      setResult("sellResult", err.message, false);
    }
  });
}

function notificationCardHtml(notification) {
  const sentText = notification.sent_at
    ? `Sent at: ${new Date(notification.sent_at).toLocaleString()}`
    : "Saved in app notifications";
  return `<article class="card"><strong>${notification.subject}</strong><br/>${notification.body}<br/><span>${sentText}</span></article>`;
}

function setupNotificationsPage() {
  const listEl = document.getElementById("notificationsList");
  const loadBtn = document.getElementById("loadNotificationsBtn");
  const generateBtn = document.getElementById("generateNotificationsBtn");
  if (!listEl) return;

  const userId = getLoggedInUserId();
  const t = getPageText();

  const renderNotifications = (items = []) => {
    if (!items.length) {
      listEl.innerHTML = `<p>${t.notifications_empty}</p>`;
      return;
    }
    listEl.innerHTML = items.map(notificationCardHtml).join("");
  };

  const loadNotifications = async () => {
    try {
      const res = await fetch(`/notifications/${userId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Unable to load notifications");
      renderNotifications(data);
      setResult("notificationsResult", `${data.length} notifications loaded.`);
    } catch (err) {
      setResult("notificationsResult", err.message || "Unable to load notifications", false);
    }
  };

  loadBtn?.addEventListener("click", loadNotifications);

  generateBtn?.addEventListener("click", async () => {
    try {
      const res = await fetch(`/notifications/generate/${userId}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Unable to generate notifications");
      const createdCount = Array.isArray(data) ? data.length : 0;
      setResult("notificationsResult", createdCount ? `${createdCount} notifications generated.` : "No new notifications were generated.");
      await loadNotifications();
    } catch (err) {
      setResult("notificationsResult", err.message || "Unable to generate notifications", false);
    }
  });

  loadNotifications();
}

setupGlobalLanguagePreference();
setupRegisterPage();
setupLoginPage();
setupCatalogPage();
setupCartPage();
setupAddBookPage();
setupBuyRentPage();
setupSellPage();
setupNotificationsPage();
setupLogoutLinks();
setupGlobalLanguagePreference();
setupLogoutMessage();
setupWelcomeVoiceGuide();
