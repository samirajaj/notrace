const en = {
  title: 'Cloud sync',
  inbox: 'Include message history and icons',
  full: 'Your server can read individual messages, sender names, app icons and contact thumbnails. Reading is separate on each device. Requires dashboard 0.3.0 or newer.',
  off: 'Off. Only this phone stores your notifications.',
  address: 'Dashboard address',
  code: 'One-time code',
  hint: 'In your private dashboard, open Linked phones and choose Pair a phone.',
  connect: 'Pair phone',
  history: 'Include saved notifications',
  consent:
    'New saved previews, including app names, packages, sender and message text, times and favorites, will be readable on this server. Large attachments stay here. Deletions and favorites sync both ways. Only pair with a server you trust.',
  historyOn: 'This includes your existing archive.',
  failed: 'Check the address and network, then generate a new code.',
  sync: 'Sync now',
  synced: 'Last sync',
  waiting: 'Waiting for first sync',
  phone: 'Phone',
  pending: 'Pending',
  offline:
    'Sync failed. Changes remain queued. Check the server and your connection.',
  revoked:
    'This phone was unlinked on the website. Disconnect here to pair again.',
  disconnect: 'Disconnect',
  confirm:
    'Stop syncing and discard pending changes? Existing copies stay on the phone and server. Unlink this phone on the website to erase its cloud copy.',
};
const ar: typeof en = {
  title: 'المزامنة السحابية',
  inbox: 'مزامنة الرسائل الفردية والأيقونات',
  full: 'سيتمكن خادمك من قراءة الرسائل الفردية وأسماء المرسلين وأيقونات التطبيقات والصور المصغّرة للجهات. حالة القراءة مستقلة على كل جهاز. يتطلب لوحة تحكم 0.3.0 أو أحدث.',
  off: 'متوقفة. تُحفظ إشعاراتك على هذا الهاتف فقط.',
  address: 'عنوان لوحة التحكم',
  code: 'رمز الربط المؤقت',
  hint: 'افتح «الهواتف المرتبطة» في لوحتك الخاصة ثم اختر «ربط هاتف».',
  connect: 'ربط هاتف',
  history: 'تضمين الإشعارات المحفوظة سابقًا',
  consent:
    'سيتمكن الخادم من قراءة المعاينات الجديدة، بما فيها أسماء التطبيقات ومعرّفاتها والمرسل ونص الرسالة والتوقيت والمفضلة. تبقى المرفقات الكبيرة على الهاتف. يتزامن الحذف والمفضلة في الاتجاهين. اربط بخادم تثق به فقط.',
  historyOn: 'يشمل ذلك الأرشيف المحفوظ سابقًا.',
  failed: 'تحقّق من العنوان والاتصال ثم أنشئ رمزًا جديدًا.',
  sync: 'مزامنة الآن',
  synced: 'آخر مزامنة',
  waiting: 'بانتظار المزامنة الأولى',
  phone: 'الهاتف',
  pending: 'قيد الانتظار',
  offline:
    'تعذّرت المزامنة. التغييرات محفوظة بانتظار الاتصال. تحقّق من الخادم والشبكة.',
  revoked: 'أُلغي الربط من الموقع. افصل الهاتف هنا لإعادة ربطه.',
  disconnect: 'فصل الهاتف',
  confirm:
    'هل تريد إيقاف المزامنة وإلغاء التغييرات المعلّقة؟ تبقى النسخ على الهاتف والخادم. لمسح النسخة السحابية، ألغِ ربط هذا الهاتف من الموقع.',
};
export const copy = (rtl: boolean) => (rtl ? ar : en);
