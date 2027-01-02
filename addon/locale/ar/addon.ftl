service-huoshanweb=Volcengine Web
service-tencenttransmart=Tencent Transmart
service-huoshan=Huoshan
service-googleapi=Google(API)
service-google=Google
service-cnki=CNKI
service-youdao=Youdao
service-youdaozhiyun=Youdao Zhiyun
service-youdaozhiyunllm=Youdao LLM
service-niutranspro=Niu Trans
service-microsoft=Microsoft
service-caiyun=Caiyun
service-libretranslate=LibreTranslate
service-mtranserver=MTranServer
service-deeplfree=DeepL (الباقة المجانية)
service-deeplpro=DeepL (باقة Pro)
service-deeplcustom=DeepLX(API)
service-deeplx=DeepLX
service-baidu=Baidu
service-baidufield=Baidu Field
service-openl=OpenL
service-tencent=Tencent
service-aliyun=Aliyun
service-xftrans=Xftrans
service-chatgpt=ChatGPT
service-customgpt1=Custom GPT 1
service-customgpt2=Custom GPT 2
service-customgpt3=Custom GPT 3
service-azuregpt=AzureGPT
service-gemini=Gemini
service-qwenmt=Qwen-MT
service-claude=Claude
service-haici=Haici
service-iciba=iCIBA
service-bing=Bing
service-pot=Pot
service-nllb=NLLB
service-mymemory=MyMemory
service-bingdict=قاموس Bing (en→zh)🔊
service-cambridgedict=قاموس Cambridge (en→other)🔊
service-haicidict=قاموس Haici (en→zh)🔊
service-collinsdict=قاموس Collins (en→zh)🔊
service-youdaodict=قاموس Youdao (en→zh)🔊
service-freedictionaryapi=FreeDictionaryAPI(en→en)
service-webliodict=قاموس Weblio (en→ja)
service-gramotadict=Gramota.ru(ru)
service-errorPrefix=[خطأ في الطلب]
    الخدمة غير متاحة، أو المفتاح السري غير صالح، أو الطلبات سريعة جدًا.
    استخدم خدمة ترجمة أخرى أو انشر المشكلة هنا:
    https://github.com/windingwind/zotero-pdf-translate/issues

    الرسالة التالية ليست من Zotero ولا من إضافة Translate، بل من

service-niutranspro-error-insufficient-balance=
    رصيد نقاط NiuTrans الحالي غير كافٍ، لذا لا يمكن إتمام طلب الترجمة.
    اشترِ نقاطًا من مركز الشحن في NiuTrans ثم أعد المحاولة.

    مركز الشحن في NiuTrans: https://niutrans.com/price

    رمز الخطأ: { $code } { $message }

service-dialog-config=الإعداد
service-dialog-title=إعداد { $service }
service-dialog-save=حفظ
service-dialog-close=إغلاق
service-dialog-help=مساعدة
service-dialog-custom-request-description=راجع توثيق واجهة API لدى مزوّد الخدمة، وأضف معاملات مخصّصة. ستُدمج مع المعاملات القياسية (model و messages و temperature و stream).
service-dialog-custom-request-title=معاملات الطلب المخصّصة
service-dialog-custom-request-add-param=إضافة معامل
service-dialog-custom-request-parameter-name=اسم المعامل
service-dialog-custom-request-parameter-value=قيمة المعامل
service-dialog-custom-request-parameter-name-placeholder=اسم المعامل
service-dialog-custom-request-parameter-value-placeholder=قيمة المعامل (بصيغة JSON)
service-dialog-custom-request-validation-title=تعذّر حفظ المعاملات المخصّصة
service-dialog-custom-request-validation-summary=بعض قيم المعاملات ليست JSON صالحًا. صحّحها ثم أعد المحاولة.
service-dialog-custom-request-validation-errors-head=يُرجى التحقق مما يلي:
service-dialog-custom-request-validation-error-invalid=- { $key }: صيغة غير صالحة ({ $detail })
service-dialog-custom-request-validation-error-empty=- { $key }: القيمة فارغة
service-dialog-custom-request-validation-error-duplicate=- { $key }: اسم معامل مكرر
service-dialog-custom-request-validation-examples-head=أمثلة لحقل القيمة:
service-dialog-custom-request-validation-example-boolean=- قيمة منطقية: false
service-dialog-custom-request-validation-example-number=- رقم: 123
service-dialog-custom-request-validation-example-string=- نص: "text"
service-dialog-custom-request-validation-example-object=- كائن: { $example }
service-dialog-custom-headers-description=راجع توثيق واجهة API لدى مزوّد الخدمة، وأضف ترويسات طلب مخصّصة (الأسماء لا تميّز بين الأحرف الكبيرة والصغيرة). ستُدمج مع الترويسات القياسية، ولا يمكن تجاوز الترويسات التي تضبطها الإضافة (Content-Type و Authorization وغيرها).
service-dialog-custom-headers-title=ترويسات الطلب المخصّصة
service-dialog-custom-headers-add-header=إضافة ترويسة
service-dialog-custom-headers-name=اسم الترويسة
service-dialog-custom-headers-value=قيمة الترويسة
service-dialog-custom-headers-name-placeholder=اسم الترويسة (مثل x-opencode-session)
service-dialog-custom-headers-value-placeholder=قيمة الترويسة
service-dialog-custom-headers-validation-title=تعذّر حفظ الترويسات المخصّصة
service-dialog-custom-headers-validation-summary=بعض الترويسات المخصّصة غير صالحة. صحّحها ثم أعد المحاولة.
service-dialog-custom-headers-validation-errors-head=يُرجى التحقق مما يلي:
service-dialog-custom-headers-validation-error-empty=- { $key }: القيمة فارغة
service-dialog-custom-headers-validation-error-duplicate=- { $key }: اسم ترويسة مكرر
service-dialog-custom-headers-validation-error-invalid-name=- { $key }: اسم ترويسة غير صالح
service-dialog-api-format-openai=OpenAI (chat/completions)
service-dialog-api-format-anthropic=Anthropic (messages)
service-gpt-dialog-thinkingLevel-hint=تُكتشف صيغة معامل التفكير تلقائيًا من نقطة النهاية (OpenAI/Azure و OpenRouter و GLM و DeepSeek و Kimi و Doubao و Qwen). لا يُرسل شيء لنقاط النهاية غير المعروفة (مثل خوادم الترحيل)، فاستخدم «الطلب المخصّص» لضبط المعامل يدويًا.
service-dialog-thinking-default=الافتراضي
service-dialog-thinking-off=إيقاف
service-dialog-thinking-low=منخفض
service-dialog-thinking-medium=متوسط
service-dialog-thinking-high=مرتفع

service-niutranspro-dialog-endpoint=نقطة النهاية
service-niutranspro-dialog-username=اسم المستخدم
service-niutranspro-dialog-password=كلمة المرور
service-niutranspro-dialog-signup=إنشاء حساب
service-niutranspro-dialog-forget=نسيت كلمة المرور
service-niutranspro-dialog-dictLib=مكتبة المصطلحات
service-niutranspro-dialog-memoryLib=ذاكرة الترجمة
service-niutranspro-dialog-tip0=انتقل إلى
service-niutranspro-dialog-tip1=منصة Niutrans السحابية
service-niutranspro-dialog-tip2=لإضافة مكتبة مصطلحات
service-niutranspro-dialog-signin=تسجيل الدخول
service-niutranspro-dialog-refresh=تحديث
service-niutranspro-dialog-signout=تسجيل الخروج

service-deeplcustom-dialog-endPoint=نقطة النهاية
service-deeplx-dialog-endPoint=نقطة النهاية

service-chatgpt-dialog-endPoint=API
service-chatgpt-dialog-model=النموذج
service-chatgpt-dialog-temperature=درجة الحرارة
service-chatgpt-dialog-apiFormat=صيغة API
service-chatgpt-dialog-prompt=الموجّه
service-gpt-dialog-prompt-hint=المتغيرات المتاحة: { $variables }. المتغير { $required } مطلوب.
service-gpt-dialog-prompt-required=أضف { $placeholder } لإرسال النص المحدد للترجمة.
service-gpt-dialog-apiFormat-hint=تقبل نقطة النهاية عنوان URL الأساسي الوارد في توثيق المزوّد: يُحوَّل https://api.deepseek.com إلى https://api.deepseek.com/v1/chat/completions (وفي صيغة Anthropic: https://api.anthropic.com/v1/messages). أي عنوان URL مكتمل أصلًا، مثل https://api.openai.com/v1/chat/completions أو https://api.openai.com/v1/responses، يُستخدم كما كُتب. في صيغة Anthropic يُرسل المفتاح في x-api-key.
service-chatgpt-dialog-stream=البث المتدفق
service-chatgpt-dialog-thinkingLevel=التفكير
service-chatgpt-dialog-custom-request=الطلب المخصّص
service-chatgpt-dialog-custom-headers=ترويسات الطلب المخصّصة

service-azuregpt-dialog-endPoint=نقطة النهاية
service-azuregpt-dialog-model=الاسم
service-azuregpt-dialog-temperature=درجة الحرارة
service-azuregpt-dialog-apiVersion=الإصدار
service-azuregpt-dialog-prompt=الموجّه
service-azuregpt-dialog-stream=البث المتدفق
service-azuregpt-dialog-thinkingLevel=التفكير
service-azuregpt-dialog-custom-request=الطلب المخصّص
service-azuregpt-dialog-custom-headers=ترويسات الطلب المخصّصة

service-xftrans-dialog-engine=محرك API

service-gemini-dialog-endPoint=نقطة النهاية
service-gemini-dialog-prompt=الموجّه
service-gemini-dialog-stream=البث المتدفق
service-gemini-dialog-thinkingLevel=التفكير

service-qwenmt-dialog-endPoint=نقطة النهاية
service-qwenmt-dialog-model=النموذج
service-qwenmt-dialog-domains=المجالات

service-claude-dialog-endPoint=نقطة النهاية
service-claude-dialog-model=النموذج
service-claude-dialog-temperature=درجة الحرارة
service-claude-dialog-prompt=الموجّه
service-claude-dialog-stream=البث المتدفق
service-claude-dialog-thinkingLevel=التفكير
service-claude-dialog-maxTokens=الحد الأقصى للرموز (Max Tokens)

service-cnki-settings=الإعدادات
service-cnki-dialog-regex=تعبير نمطي (Regex) لإزالة إعلانات CNKI
service-cnki-dialog-split=تقسيم الترجمة تلقائيًا لما يزيد على 800 حرف

service-mymemory-dialog-userEmail=ترقية مجانية: أدخل بريدًا إلكترونيًا لتحصل على 5 آلاف حرف يوميًا لكل عنوان IP

service-aliyun-dialog-action=الإجراء
service-aliyun-dialog-scene=السيناريو

service-tencent-dialog-secretid=Secret ID
service-tencent-dialog-secretkey=Secret Key
service-tencent-dialog-region=المنطقة
service-tencent-dialog-projectid=معرّف المشروع (Project ID)
service-tencent-dialog-termrepoid=معرّفات مستودعات المصطلحات (اختياري)
service-tencent-dialog-sentrepoid=معرّفات مستودعات الجمل (اختياري)

service-youdaozhiyun-dialog-domain=المجال
service-youdaozhiyunllm-dialog-model=النموذج
service-youdaozhiyunllm-dialog-pro=Youdao LLM Pro-14B
service-youdaozhiyunllm-dialog-lite=Youdao LLM Lite-1.5B
service-youdaozhiyunllm-dialog-prompt=الموجّه
service-youdaozhiyunllm-dialog-stream=البث المتدفق

readerpopup-translate-label=ترجمة
readerpopup-addToNote-label=إضافة الترجمة إلى ملاحظة

pref-title=الترجمة

field-titleTranslation=ترجمة العنوان
field-abstractTranslation=ترجمة الملخص

status-translating=جارٍ الترجمة...
sideBarIcon-title=ترجمة التعليق التوضيحي

service-manageKeys-title=إدارة مفاتيح خدمات الترجمة
service-manageKeys-head=أدِر جميع مفاتيح خدمات الترجمة. عدّل JSON مباشرة ثم انقر «حفظ».
service-manageKeys-save=حفظ
service-manageKeys-close=إغلاق

service-renameServices-title=إعادة تسمية خدمات Custom GPT
service-renameServices-head=أدخل الاسم الجديد ثم انقر «حفظ».
service-renameServices-hint=تسري التغييرات بعد إعادة تشغيل الإضافة أو Zotero
service-renameServices-save=حفظ
service-renameServices-close=إغلاق

service-libretranslate-dialog-endPoint=نقطة نهاية API

service-mtranserver-dialog-endPoint=نقطة النهاية
service-mtranserver-dialog-versionlabel=استخدام MTranServer v3.0.0 أو أحدث

service-pot-dialog-port=المنفذ

service-nllb-dialog-model=نموذج nllb
service-nllb-dialog-apiendpoint=نقطة نهاية nllb-api
service-nllb-dialog-apistream=البث المتدفق في nllb-api
service-nllb-dialog-serveendpoint=نقطة نهاية nllb-serve
service-nllb-dialog-apilabel=توثيق nllb-api
service-nllb-dialog-servelabel=توثيق nllb-serve

service-saetta=Saetta AI
service-wordstalk=WordsTalk للترجمة الأكاديمية
service-wordstalk-info=احصل على مفتاح شخصي من الرابط أدناه، والصقه في حقل المفتاح السري (Secret) في إعدادات الترجمة، ثم حدد نصًا لترجمته. تستهلك هذه الخدمة حصة الترجمة السريعة المدفوعة في WordsTalk. يُترجم النص الذي يحتوي على أحرف صينية (بما فيها أحرف الكانجي اليابانية) إلى الإنجليزية، ويُترجم غيره إلى الصينية المبسطة. لا ينطبق إعداد اللغة الهدف. الحد الأقصى 5,000 حرف لكل طلب.
service-wordstalk-error-key=أدخل مفتاح WordsTalk الشخصي المفعّل من https://wordstalk.ai/connect-tools. تحقق من نسخ المفتاح كاملًا.
service-wordstalk-error-empty=حدد نصًا لترجمته.
service-wordstalk-error-length=يسمح WordsTalk بما يصل إلى 5,000 حرف لكل طلب. حدد مقطعًا أقصر.
service-wordstalk-error-quota=حصتك من الترجمة السريعة في WordsTalk غير كافية. تحقق من رصيدك في WordsTalk.
service-wordstalk-error-request=تعذّر على WordsTalk قبول طلب الترجمة هذا. تحقق من النص المحدد أو تواصل مع دعم WordsTalk.
service-wordstalk-error-rate=يتلقى WordsTalk طلبات كثيرة جدًا. انتظر قليلًا قبل إعادة المحاولة.
service-wordstalk-error-network=لم يكتمل طلب WordsTalk. تحقق من اتصالك ورصيد حسابك قبل إعادة المحاولة، فربما عالج الخادم الطلب بالفعل.
service-wordstalk-error-server=أعاد WordsTalk رمز HTTP { $status }. تحقق من رصيدك أو تواصل مع دعم WordsTalk قبل إعادة المحاولة.
service-wordstalk-error-response=لم يُعِد WordsTalk ترجمة صالحة. تحقق من رصيدك أو تواصل مع دعم WordsTalk قبل إعادة المحاولة.
