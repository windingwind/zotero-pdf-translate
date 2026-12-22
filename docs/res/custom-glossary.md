# 自定义术语

## 使用

在翻译设置中点击“自定义术语”。勾选全局启用，在列表中选择记录即可编辑；添加按钮清空编辑表单，保存术语才提交编辑。关闭窗口取消尚未保存的字段修改，已保存操作和全局开关立即生效。列表支持搜索；每条记录的启用状态、大小写和完整单词规则可单独设置。删除和清空均需确认。PDF/EPUB/网页阅读器选中文字后，划词弹窗的“添加到自定义术语”自动填入选词，已有相同原词则编辑该记录。

模式为 expand（英文全称展开）、replace（默认，强制指定译文）、keep（保留实际匹配原文）、both（指定译文附带全角括号原文）。expand 必须提供 fullName，replace/both 必须提供 target。原词不能为空。英文全称和译文不会被再次递归匹配。

导入按钮选择 UTF-8 CSV 或 JSON。选择覆盖需再次确认；取消覆盖则追加导入；追加时有重复原词会询问覆盖或跳过。文件内重复 source 视为无效，原词按精确字符串判断重复。导出格式由文件扩展名决定，必须为 .csv 或 .json。导入完整校验后才保存，不会逐行部分写入。

## 格式

CSV 第一行必须严格为以下字段，布尔值使用小写 true/false；含逗号、双引号、换行的字段使用 CSV 双引号引用，内部双引号写为两个双引号。

```csv
source,fullName,target,mode,caseSensitive,wholeWord,enabled
STAR,Simultaneous Transmit and Receive,同时收发,replace,true,true,true
```

JSON 顶层为数组：

```json
[
  {
    "source": "STAR",
    "fullName": "Simultaneous Transmit and Receive",
    "target": "同时收发",
    "mode": "replace",
    "caseSensitive": true,
    "wholeWord": true,
    "enabled": true
  }
]
```

## 实现与存储

公共翻译调度在 src/modules/services/index.ts；引擎均接受 TranslateTaskProcessor，输入 raw，输出 result。原有输入归一化在 src/utils/task.ts，结果去空行和 resultRegex 在公共调度中，术语处理在引擎调用内部完成。元数据、批注、笔记和阅读器等入口继续沿用原调度及存储逻辑。设置由 preferenceWindow 注册 XUL 面板，术语窗口使用原有 Toolkit Dialog 和 Fluent addon.ftl。

新增 src/utils/glossary.ts 封装存储、校验、CSV 解析和匹配；新增 src/modules/settings/glossary.ts 管理窗口与导入导出。reader.ts 增加划词按钮；task.ts 增加可选缓存修订字段；services/index.ts 在公共入口包装处理器，并按全局开关与术语 manifest 区分缓存；addon/prefs.js 增加默认关闭开关和空索引；中英文 addon.ftl 增加所有界面文字。插件身份、版本、更新地址、依赖均未修改。

数据保存在 Zotero 配置档案的 prefs.js 中，通过现有 Zotero.Prefs 机制读取。键前缀为 extensions.zotero.ZoteroPDFTranslate.glossary：enabled 为全局开关，manifest 为修订及分块数索引，data.<修订>.<序号> 为每块最多 4000 个 UTF-16 代码单元的 JSON。先写新块再更新索引，随后清理旧块。没有独立术语文件；大量术语仍会增加 prefs.js 大小，分块避免单项过大，但不是无限容量数据库。

匹配基于本次输入快照，使用转义后的字面量 sticky 正则；按长度优先，在原文位置单次扫描，词边界使用 Unicode 字母、数字、下划线判断。规则仅在 manifest 改变后重建。规则在每次异步引擎调用前完成匹配，不存在请求间共享的临时替换映射。

强制模式采用本地固定片段拼接，其他文本片段分别交给原引擎，完全避免占位符丢失、拆分或泄漏。流式输出写入独立 custom 子任务，最终完成才更新原任务结果；不实时展示分段流。子任务失败会进入原有异常和备用引擎流程；不会提交部分译文。术语关闭、术语库为空或没有匹配时直接调用原处理器。

## 已知取舍与未验证项

仅做源码阅读与静态逻辑审查，未安装依赖、编译、打包、运行或执行测试，未启动 Zotero。

保护术语会切断句子上下文，增加 API 请求次数与限流风险；词典引擎可能无法给句子片段提供自然译文。整体质量不能保证等同于一次完整句子的翻译。术语命中时音频为空，流式显示等待最终结果。长文本沿用引擎自身长度限制，没有新增通用分段器。

常见 HTML 标签、代码块、行内代码、数学公式、链接地址和实体被跳过；这是保守的语法识别，不是完整 HTML/Markdown/LaTeX 解析器，复杂嵌套、跨标签术语、特殊数学环境仍需验证。HTML 文本中的用户指定译文以原样字符串拼接，应避免把标记语法当作普通译文输入。原有 resultRegex 后处理仍可能删除指定译文。

已保存的标题、摘要、批注和笔记译文不会因术语编辑自动重写，需要重新发起翻译。全局关闭后行为回到原流程。多个术语编辑窗口同时保存采用最后保存覆盖，因此建议一次只使用一个管理窗口。Toolkit Dialog 的加载回调、FilePicker、不同 Zotero 版本的 DOM/API 兼容性尚需实际验证。

## 手动验证清单

- 关闭功能及空库时，检查各引擎的原行为。
- 四种模式、可选字段与必填字段、单条停用、重启持久化。
- STAR/START/star、SI/SIC/SINR/SIGNAL、长短短语重叠、同词多次、大小写和完整单词开关。
- 括号、换行、正则特殊字符、中文相邻边界和 Unicode 字符。
- 划词新增、同名编辑、保存和关闭取消。
- 搜索、删除、清空确认及取消。
- CSV 中文、逗号、双引号、内嵌换行、UTF-8 BOM 和 JSON 往返。
- 无效字段、重复记录、损坏文件、错误扩展名不改变现有库；追加、覆盖与跳过。
- 修改术语和开关后重新翻译同一输入，确认不使用旧缓存。
- 同时使用多个引擎及并发请求、请求失败与备用引擎。
- PDF 段落、EPUB、网页、标题、摘要、批注、笔记、侧栏和长文本。
- HTML/Markdown/LaTeX、流式模型、词典、速率限制与返回空结果。
- 中英文窗口、文件选择及导出覆盖提示、不同 Zotero 版本。

## 用户自行执行的命令

当前 package.json 的 build 脚本包含 TypeScript 检查和 scaffold 构建；构建输出目录由 zotero-plugin.config.ts 指定为 build。编译与打包使用同一 build 命令，无独立 package 脚本。以下命令未执行。

```powershell
npm ci
npm run build
```
