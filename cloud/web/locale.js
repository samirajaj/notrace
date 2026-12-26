import { action } from './icons.js';

const words = {
  noDevices: ['No phones are linked yet.', 'لا توجد هواتف مرتبطة بعد.'],
  synced: ['Last sync', 'آخر مزامنة'],
  server: ['Server address', 'عنوان الخادم'],
  oneTime: ['Single-use code', 'رمز لمرة واحدة'],
  expires: ['Expires in', 'تنتهي الصلاحية خلال'],
  codeExpired: [
    'Code expired. Request a new code to pair.',
    'انتهت صلاحية الرمز. اطلب رمزًا جديدًا للربط.',
  ],
  cancel: ['Cancel', 'إلغاء'],
  originError: [
    'Open the configured dashboard address and try again.',
    'افتح عنوان لوحة التحكم المضبوط على الخادم وحاول مجددًا.',
  ],
  breakdown: ['Activity by app', 'النشاط حسب التطبيق'],
  counted: [
    'Each message counts once. Notifications without individual messages count as one item.',
    'تُحسب كل رسالة مرة واحدة. ويُحسب الإشعار الذي لا يحتوي على رسائل فردية كعنصر واحد.',
  ],
  storage: ['Cloud storage', 'التخزين السحابي'],
  noStats: [
    'Your app activity will appear here after the first sync.',
    'سيظهر نشاط تطبيقاتك بعد أول مزامنة.',
  ],
  aboutThread: ['About this conversation', 'معلومات المحادثة'],
  chatEmpty: ['No conversations yet', 'لا توجد محادثات بعد'],
  pickHint: [
    'Select someone from your inbox to see their messages.',
    'اختر محادثة من الوارد لقراءة رسائلها.',
  ],
  noMessages: ['No matching messages', 'لا توجد رسائل مطابقة'],
  filters: ['Sort and filter', 'الترتيب والتصفية'],
  content: ['Content', 'المحتوى'],
  today: ['Today', 'اليوم'],
  yesterday: ['Yesterday', 'أمس'],
  noFavorites: ['No favorites yet', 'لا توجد عناصر مفضلة بعد'],
  saveHint: [
    'Use the star beside a notification to save it here.',
    'اضغط على النجمة بجانب الإشعار لحفظه هنا.',
  ],
  clearSearch: ['Clear search and filters', 'مسح البحث وإعادة ضبط الفلاتر'],
  noMatches: [
    'Try another search or clear the filters.',
    'جرّب البحث بكلمات أخرى أو امسح الفلاتر.',
  ],
  menu: ['Apps and settings', 'التطبيقات والإعدادات'],
  navigation: ['Main navigation', 'التنقل الرئيسي'],
  showKey: ['Show owner key', 'إظهار مفتاح المالك'],
  hideKey: ['Hide owner key', 'إخفاء مفتاح المالك'],
  dark: ['Use dark theme', 'استخدام المظهر الداكن'],
  light: ['Use light theme', 'استخدام المظهر الفاتح'],
  any: ['All', 'الكل'],
  searchThread: ['Search this conversation', 'ابحث في هذه المحادثة'],
  searchInbox: ['Search people and messages', 'ابحث عن شخص أو رسالة'],
  inbox: ['Inbox', 'الوارد'],
  activity: ['Activity', 'الإحصائيات'],
  statsHint: [
    'Storage for the private dashboard database only.',
    'مساحة قاعدة بيانات لوحة التحكم الخاصة فقط.',
  ],
  savedCount: ['Stored notifications', 'الإشعارات المحفوظة'],
  messages: ['Individual messages', 'الرسائل الفردية'],
  images: ['Shared thumbnails', 'الصور المصغّرة'],
  disk: ['Database size', 'حجم قاعدة البيانات'],
  manualHint: [
    'Reading status applies to this dashboard only.',
    'حالة القراءة تخص لوحة التحكم فقط.',
  ],
  previewHint: [
    'Previews are grouped by app. For detailed history, enable individual messages and icons when pairing.',
    'تُجمع المعاينات حسب التطبيق. لإظهار سجل الرسائل اختر مزامنة الرسائل الفردية والأيقونات عند الربط.',
  ],
  unread: ['Unread', 'غير المقروء'],
  groups: ['Groups', 'المجموعات'],
  alerts: ['Alerts', 'التنبيهات'],
  selectRoom: ['Choose a conversation', 'اختر محادثة'],
  earlier: ['Previous messages', 'الرسائل الأقدم'],
  resetRead: ['Mark as unread', 'تحديد كغير مقروء'],
  markRead: ['Mark as read', 'تحديد كمقروء'],
  markAll: ['Mark all as read', 'تحديد الكل كمقروء'],
  confirmRead: [
    'Mark this conversation as read on the dashboard?',
    'تحديد هذه المحادثة كمقروءة في لوحة التحكم؟',
  ],
  back: ['Back', 'رجوع'],
  moreInfo: ['View original preview', 'عرض معاينة الإشعار'],
  reveal: ['Open to reveal preview', 'افتح لعرض المعاينة'],
  welcome: [
    'Sign in to your private notification archive.',
    'سجّل الدخول إلى أرشيف إشعاراتك الخاص.',
  ],
  key: ['Owner key', 'مفتاح المالك'],
  private: [
    'Only paired phones can sync previews.',
    'تتم المزامنة من الهواتف المرتبطة فقط.',
  ],
  login: ['Sign in', 'تسجيل الدخول'],
  logout: ['Sign out', 'تسجيل الخروج'],
  theme: ['Appearance', 'المظهر'],
  all: ['All notifications', 'كل الإشعارات'],
  stars: ['Favorites', 'المفضلة'],
  apps: ['Applications', 'التطبيقات'],
  devices: ['Linked phones', 'الهواتف المرتبطة'],
  refresh: ['Refresh', 'تحديث'],
  search: ['Search the archive', 'ابحث في الأرشيف'],
  day: ['Filter by date', 'تصفية حسب التاريخ'],
  from: ['From', 'من تاريخ'],
  through: ['Through', 'إلى تاريخ'],
  sort: ['Sort by', 'ترتيب حسب'],
  newest: ['Newest', 'الأحدث'],
  oldest: ['Oldest', 'الأقدم'],
  relevant: ['Best match', 'الأكثر تطابقًا'],
  kind: ['All content', 'كل المحتوى'],
  links: ['Links', 'الروابط'],
  numbers: ['Numbers', 'الأرقام'],
  results: ['Results', 'النتائج'],
  clear: ['Reset', 'إعادة ضبط'],
  more: ['Load more', 'عرض المزيد'],
  close: ['Close', 'إغلاق'],
  empty: ['Nothing here yet', 'الأرشيف فارغ'],
  noResults: ['No matching notifications', 'لا توجد إشعارات مطابقة'],
  waiting: [
    'Pair your Android phone to see saved previews here.',
    'اربط هاتف أندرويد لعرض الإشعارات المحفوظة هنا.',
  ],
  pair: ['Pair a phone', 'ربط هاتف'],
  instructions: [
    'In Notrace, open Settings → Cloud sync and enter this address and one-time code. Use it within five minutes.',
    'في تطبيق Notrace افتح الإعدادات ثم المزامنة السحابية وأدخل هذا العنوان والرمز المؤقت. ينتهي الرمز بعد خمس دقائق.',
  ],
  phone: ['Phone', 'الهاتف'],
  never: ['Waiting for first sync', 'بانتظار المزامنة الأولى'],
  remove: ['Delete', 'حذف'],
  removeConfirm: [
    'Delete this preview from the website and the paired phone at next sync?',
    'حذف هذه المعاينة من الموقع والهاتف المرتبط عند المزامنة التالية؟',
  ],
  forget: ['Unlink & erase cloud copy', 'إلغاء الربط ومسح النسخة السحابية'],
  forgetConfirm: [
    'Stop this phone from syncing and erase its cloud archive? The phone keeps its local records.',
    'هل تريد إيقاف مزامنة هذا الهاتف ومسح نسخته السحابية؟ ستبقى السجلات المحلية على الهاتف.',
  ],
  star: ['Add to favorites', 'إضافة إلى المفضلة'],
  unstar: ['Remove favorite', 'إزالة من المفضلة'],
  missing: ['No preview text', 'لا يتوفر نص للمعاينة'],
  loading: ['Loading…', 'جارٍ التحميل…'],
  expired: [
    'Sign in again or check the owner key.',
    'سجّل الدخول مجددًا أو تحقق من مفتاح المالك.',
  ],
  error: ['Request failed. Try again.', 'تعذّر تنفيذ الطلب. حاول مجددًا.'],
  limited: ['Too many attempts. Wait a minute.', 'محاولات كثيرة. انتظر دقيقة.'],
};
export const el = id => document.getElementById(id);
export const lang =
  localStorage.lang || (navigator.language.startsWith('ar') ? 'ar' : 'en');
export const t = key => words[key][lang === 'ar' ? 1 : 0];

function applyTheme(value) {
  document.documentElement.dataset.theme = value;
  const dark = value === 'dark';
  action('theme', dark ? 'sun' : 'moon', t(dark ? 'light' : 'dark'));
}
export function localize() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  applyTheme(
    localStorage.theme ||
      (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'),
  );
  el('theme').onclick = () => {
    localStorage.theme =
      document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(localStorage.theme);
  };
  action(
    'language',
    'globe',
    lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية',
  );
  action('close', 'close', t('close'));
  el('language').onclick = () => {
    localStorage.lang = lang === 'ar' ? 'en' : 'ar';
    location.reload();
  };
  document.querySelectorAll('[data-t]').forEach(node => {
    node.textContent = t(node.dataset.t);
  });
  document.querySelectorAll('[data-label]').forEach(node => {
    node.setAttribute('aria-label', t(node.dataset.label));
    if (node instanceof HTMLInputElement)
      node.placeholder = t(node.dataset.label);
  });
}
