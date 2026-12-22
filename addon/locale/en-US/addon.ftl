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
service-deeplfree=DeepL(Free Plan)
service-deeplpro=DeepL(Pro Plan)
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
service-bingdict=Bing Dict(en→zh)🔊
service-cambridgedict=Cambridge Dict(en→other)🔊
service-haicidict=Haici Dict(en→zh)🔊
service-collinsdict=Collins Dict(en→zh)🔊
service-youdaodict=Youdao Dict(en→zh)🔊
service-freedictionaryapi=FreeDictionaryAPI(en→en)
service-webliodict=Weblio Dict(en→ja)
service-gramotadict=Gramota.ru(ru)
service-errorPrefix=[Request Error]
    Service not available, invalid secret, or request too fast.
    Use another translation service or post the issue here: 
    https://github.com/windingwind/zotero-pdf-translate/issues
    
    The message below is not Zotero or the Translate plugin, but from

service-niutranspro-error-insufficient-balance=
    The current NiuTrans points balance is insufficient, so the translation request cannot be completed.
    Please purchase points from the NiuTrans recharge center and try again.

    NiuTrans recharge center: https://niutrans.com/price

    Error code: { $code } { $message }

service-dialog-config=Config
service-dialog-title={ $service } Config
service-dialog-save=Save
service-dialog-close=Close
service-dialog-help=Help
service-dialog-custom-request-description=Refer to API documentation of service provider, add custom parameters. These will be merged with the standard parameters (model, messages, temperature, stream).
service-dialog-custom-request-title=Custom Request Parameters
service-dialog-custom-request-add-param=Add Parameter
service-dialog-custom-request-parameter-name=Parameter Name
service-dialog-custom-request-parameter-value=Parameter Value
service-dialog-custom-request-parameter-name-placeholder=Parameter name
service-dialog-custom-request-parameter-value-placeholder=Parameter value (JSON format)
service-dialog-custom-request-validation-title=Can't Save Custom Parameters
service-dialog-custom-request-validation-summary=Some parameter values are not valid JSON. Please fix them and try again.
service-dialog-custom-request-validation-errors-head=Please check:
service-dialog-custom-request-validation-error-invalid=- { $key }: invalid format ({ $detail })
service-dialog-custom-request-validation-error-empty=- { $key }: value is empty
service-dialog-custom-request-validation-error-duplicate=- { $key }: duplicate parameter name
service-dialog-custom-request-validation-examples-head=Examples for the value field:
service-dialog-custom-request-validation-example-boolean=- Boolean: false
service-dialog-custom-request-validation-example-number=- Number: 123
service-dialog-custom-request-validation-example-string=- Text: "text"
service-dialog-custom-request-validation-example-object=- Object: { $example }
service-dialog-custom-headers-description=Refer to API documentation of service provider, add custom request headers (names are case-insensitive). These will be merged with the standard headers; headers set by the plugin (Content-Type, Authorization, etc.) cannot be overridden.
service-dialog-custom-headers-title=Custom Request Headers
service-dialog-custom-headers-add-header=Add Header
service-dialog-custom-headers-name=Header Name
service-dialog-custom-headers-value=Header Value
service-dialog-custom-headers-name-placeholder=Header name (e.g. x-opencode-session)
service-dialog-custom-headers-value-placeholder=Header value
service-dialog-custom-headers-validation-title=Can't Save Custom Headers
service-dialog-custom-headers-validation-summary=Some custom headers are not valid. Please fix them and try again.
service-dialog-custom-headers-validation-errors-head=Please check:
service-dialog-custom-headers-validation-error-empty=- { $key }: value is empty
service-dialog-custom-headers-validation-error-duplicate=- { $key }: duplicate header name
service-dialog-custom-headers-validation-error-invalid-name=- { $key }: invalid header name
service-dialog-api-format-openai=OpenAI (chat/completions)
service-dialog-api-format-anthropic=Anthropic (messages)
service-gpt-dialog-thinkingLevel-hint=The thinking parameter format is auto-detected from the endpoint (OpenAI/Azure, OpenRouter, GLM, DeepSeek, Kimi, Doubao, Qwen). Nothing is sent for unrecognized endpoints (e.g. relays) — use Custom Request to set the parameter manually.
service-dialog-thinking-default=Default
service-dialog-thinking-off=Off
service-dialog-thinking-low=Low
service-dialog-thinking-medium=Medium
service-dialog-thinking-high=High

service-niutranspro-dialog-endpoint=Endpoint
service-niutranspro-dialog-username=Username
service-niutranspro-dialog-password=Password
service-niutranspro-dialog-signup=Sign up
service-niutranspro-dialog-forget=Forget
service-niutranspro-dialog-dictLib=Dict Lib
service-niutranspro-dialog-memoryLib=Memory Lib
service-niutranspro-dialog-tip0=Please go to the
service-niutranspro-dialog-tip1=Niutrans Cloud Platform
service-niutranspro-dialog-tip2=to add the term dictionary library
service-niutranspro-dialog-signin=Sign In
service-niutranspro-dialog-refresh=Refresh
service-niutranspro-dialog-signout=Sign Out

service-deeplcustom-dialog-endPoint=EndPoint
service-deeplx-dialog-endPoint=EndPoint

service-chatgpt-dialog-endPoint=API
service-chatgpt-dialog-model=Model
service-chatgpt-dialog-temperature=Temp
service-chatgpt-dialog-apiFormat=API Format
service-chatgpt-dialog-prompt=Prompt
service-gpt-dialog-prompt-hint=Available variables: { $variables }. { $required } is required.
service-gpt-dialog-prompt-required=Please add { $placeholder } so the selected text can be sent for translation.
service-gpt-dialog-apiFormat-hint=The EndPoint accepts the base URL from the provider docs: https://api.deepseek.com becomes https://api.deepseek.com/v1/chat/completions (Anthropic format: https://api.anthropic.com/v1/messages). Any already complete URL, e.g. https://api.openai.com/v1/chat/completions or https://api.openai.com/v1/responses, is used as typed. For the Anthropic format the key is sent as x-api-key.
service-chatgpt-dialog-stream=Stream
service-chatgpt-dialog-thinkingLevel=Thinking
service-chatgpt-dialog-custom-request=Custom Request
service-chatgpt-dialog-custom-headers=Custom Request Headers

service-azuregpt-dialog-endPoint=EndPoint
service-azuregpt-dialog-model=Name
service-azuregpt-dialog-temperature=Temp
service-azuregpt-dialog-apiVersion=Version
service-azuregpt-dialog-prompt=Prompt
service-azuregpt-dialog-stream=Stream
service-azuregpt-dialog-thinkingLevel=Thinking
service-azuregpt-dialog-custom-request=Custom Request
service-azuregpt-dialog-custom-headers=Custom Request Headers

service-xftrans-dialog-engine=API Engine

service-gemini-dialog-endPoint=EndPoint
service-gemini-dialog-prompt=Prompt
service-gemini-dialog-stream=Stream
service-gemini-dialog-thinkingLevel=Thinking

service-qwenmt-dialog-endPoint=EndPoint
service-qwenmt-dialog-model=Model
service-qwenmt-dialog-domains=Domains

service-claude-dialog-endPoint=EndPoint
service-claude-dialog-model=Model
service-claude-dialog-temperature=Temp
service-claude-dialog-prompt=Prompt
service-claude-dialog-stream=Stream
service-claude-dialog-thinkingLevel=Thinking
service-claude-dialog-maxTokens=Max Tokens

service-cnki-settings=Settings
service-cnki-dialog-regex=CNKI Addvertisements Regex
service-cnki-dialog-split=Automatically split translation for more than 800 characters

service-mymemory-dialog-userEmail=Free upgrade: enter email for 5K chars/day per IP

service-aliyun-dialog-action=Action
service-aliyun-dialog-scene=Scene

service-tencent-dialog-secretid=Secret ID
service-tencent-dialog-secretkey=Secret Key
service-tencent-dialog-region=Region
service-tencent-dialog-projectid=Project ID
service-tencent-dialog-termrepoid=Term Repo IDs (optional)
service-tencent-dialog-sentrepoid=Sent Repo IDs (optional)

service-youdaozhiyun-dialog-domain=Domain
service-youdaozhiyunllm-dialog-model=Model
service-youdaozhiyunllm-dialog-pro=Youdao LLM Pro-14B
service-youdaozhiyunllm-dialog-lite=Youdao LLM Lite-1.5B
service-youdaozhiyunllm-dialog-prompt=Prompt
service-youdaozhiyunllm-dialog-stream=Stream

readerpopup-translate-label=Translate
readerpopup-addToNote-label=Add Translation to Note

pref-title=Translate

field-titleTranslation=Title Translation
field-abstractTranslation=Abstract Translation

status-translating=Translating...
sideBarIcon-title=Translate annotation

service-manageKeys-title=Manage Translation Service Keys
service-manageKeys-head=Manage all translation service keys. Edit the JSON directly and click Save.
service-manageKeys-save=Save
service-manageKeys-close=Close

service-renameServices-title=Rename Custom GPT Services
service-renameServices-head=Input the new name and click Save.
service-renameServices-hint=Changes take effect after restarting the plugin or Zotero
service-renameServices-save=Save
service-renameServices-close=Close

service-libretranslate-dialog-endPoint=API Endpoint

service-mtranserver-dialog-endPoint=EndPoint
service-mtranserver-dialog-versionlabel=Use MTranServer v3.0.0+

service-pot-dialog-port=Port

service-nllb-dialog-model=nllb Model
service-nllb-dialog-apiendpoint=nllb-api EndPoint
service-nllb-dialog-apistream=nllb-api Stream
service-nllb-dialog-serveendpoint=nllb-serve EndPoint
service-nllb-dialog-apilabel=nllb-api Docs
service-nllb-dialog-servelabel=nllb-serve Docs

service-wordstalk=WordsTalk Academic Translation
service-wordstalk-info=Get a personal key from the link below, paste it into the Secret field in Translation settings, then select text to translate. Uses paid WordsTalk fast-translation quota. Text containing Chinese characters (including Japanese kanji) is translated into English; other text into simplified Chinese. The target-language setting does not apply. Up to 5,000 characters per request.
service-wordstalk-error-key=Enter an enabled WordsTalk personal key from https://wordstalk.ai/connect-tools. Check that the full key was copied correctly.
service-wordstalk-error-empty=Select some text to translate.
service-wordstalk-error-length=WordsTalk allows up to 5,000 characters per request. Select a shorter passage.
service-wordstalk-error-quota=Your WordsTalk fast-translation quota is insufficient. Check your balance on WordsTalk.
service-wordstalk-error-request=WordsTalk could not accept this translation request. Check the selected text or contact WordsTalk support.
service-wordstalk-error-rate=WordsTalk is receiving too many requests. Please wait before trying again.
service-wordstalk-error-network=The WordsTalk request did not complete. Check your connection and account balance before retrying; the server may already have processed it.
service-wordstalk-error-server=WordsTalk returned HTTP { $status }. Check your balance or contact WordsTalk support before retrying.
service-wordstalk-error-response=WordsTalk returned no valid translation. Check your balance or contact WordsTalk support before retrying.

glossary-title = Custom glossary
glossary-enabled = Enable
glossary-search = Search terms
glossary-source = Source term
glossary-fullName = English full name
glossary-target = Target translation
glossary-mode = Mode
glossary-caseSensitive = Case sensitive
glossary-wholeWord = Whole word
glossary-expand = Expand English full name
glossary-replace = Force target translation
glossary-keep = Keep original
glossary-both = Target with original
glossary-add = Add
glossary-save = Save term
glossary-delete = Delete
glossary-clear = Clear all
glossary-import = Import
glossary-export = Export
glossary-cancel = Close / cancel unsaved changes
glossary-confirm = Confirm removal or replacement of the selected glossary data?
glossary-overwrite = A term with this source already exists. Overwrite it?
glossary-import-replace = Replace the entire glossary? Choose Cancel to append instead.
glossary-duplicates = Overwrite duplicate source terms? Choose Cancel to skip duplicates.
glossary-invalid = Invalid glossary data. Check fields, duplicate sources, mode, and boolean values.
glossary-empty = A glossary translation segment returned an empty result.
glossary-quick = Add to custom glossary

glossary-term = Term
glossary-full = Full name
glossary-chinese = Chinese
glossary-toggle-all = Enable / disable all terms (entire glossary)
