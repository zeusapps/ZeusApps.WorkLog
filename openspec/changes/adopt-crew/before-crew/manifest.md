# Before Crew: manifest

This folder keeps the files that the change `adopt-crew` replaces or deletes. Each copy is the committed file at commit `734c9dc` (tag `pre-crew`), written as bytes, so line endings are kept and the SHA-256 of the copy equals the hash below.

Files marked `listed` are generated OpenSpec files. They are not copied: OpenSpec rewrites them and the tag holds them. This covers `.agents/skills/.openspec-target`, `.agents/skills/openspec-*/SKILL.md`, `.claude/skills/openspec-*/SKILL.md` and `.claude/commands/opsx/*.md`.

To restore a file: `git show pre-crew:<path>` gives its content, or copy the file from this folder back to `<path>`.

| Path | SHA-256 | Commit | Status |
| --- | --- | --- | --- |
| `.agents/roles/code-analyzer.md` | `c3c57409ccdacb1c4b539a0bc870008702bfefc6dec22156e3903891c317ba1b` | `734c9dc` | copied |
| `.agents/roles/developer.md` | `b8de215b7222978ca7843baea7f3c6cf725c3703cb8ed969059fe2cf308f947e` | `734c9dc` | copied |
| `.agents/roles/project-facts.md` | `87af8b9be165063b7b6a44265e28c258c54f4281752e8ca078d5a93a0e3e6729` | `734c9dc` | copied |
| `.agents/roles/qa.md` | `cbb117e98c61a8c54a50e3b6446faadd30649d0679b6244df4ed5b2bdadeeb9b` | `734c9dc` | copied |
| `.agents/skills/.openspec-target` | `243b0dc9b847e66c440dca985e10fe0ce9e29c379b018ddd5747ba8948f84cc8` | `734c9dc` | listed |
| `.agents/skills/openspec-apply-change/SKILL.md` | `27862569fe0094adf569d505598f48f78107e1c7efe4f8147a2913913c18e5e7` | `734c9dc` | listed |
| `.agents/skills/openspec-archive-change/SKILL.md` | `a6fdb8a1dee75270e8948228e70524de1a95f7c54acc7e3921f725b3ab696614` | `734c9dc` | listed |
| `.agents/skills/openspec-bulk-archive-change/SKILL.md` | `a7ca5de5fdd259c12e6e3a1f889182bc666be5c8e3d4b77c3baa3d88c6abddbb` | `734c9dc` | listed |
| `.agents/skills/openspec-continue-change/SKILL.md` | `26aef24de1fb98840176f8d7b22b6159ea2def662c1cee2f5478a3e4c78138c2` | `734c9dc` | listed |
| `.agents/skills/openspec-explore/SKILL.md` | `125d99cc4c4b4e78c5b1e7af689d41d01164b853d7372aa57e3697945e9a8011` | `734c9dc` | listed |
| `.agents/skills/openspec-ff-change/SKILL.md` | `f9ca54446185b2895eb4f5a0e4f7a889d1dd95e5cd925c0fc90deff9aa89a4be` | `734c9dc` | listed |
| `.agents/skills/openspec-new-change/SKILL.md` | `52382f0e22c21f718bec40bafa0896e8a92ae3cdf7a9740349c65c74e3f2da8f` | `734c9dc` | listed |
| `.agents/skills/openspec-onboard/SKILL.md` | `500b347a9d69db2b30f7a7fad2644ad8fa6a9d8b31eaf5b25391293b38f982d7` | `734c9dc` | listed |
| `.agents/skills/openspec-propose/SKILL.md` | `58d0180986389fc8a2b679a82eac2468ec9e0c67fd93e391e3f6fb15dd6c9cd7` | `734c9dc` | listed |
| `.agents/skills/openspec-sync-specs/SKILL.md` | `5e6e70f71768b0c87c1ec1f7413a4709a93bef4f4a3a72fab9775d955ed739e8` | `734c9dc` | listed |
| `.agents/skills/openspec-update-change/SKILL.md` | `06143c47129b92732f02f163d7554bbb45c3df65bda0ac922116fc434b70a1b5` | `734c9dc` | listed |
| `.agents/skills/openspec-verify-change/SKILL.md` | `604f6e155f3170a706f1fbc30aa53cbe430c09b7f8b5e84fcc582740cb93ed93` | `734c9dc` | listed |
| `.agents/templates/analysis-report.md` | `a2b2569e47d197937978a2361ae694170da8eeab3eaa7b9ba0328d821e1da656` | `734c9dc` | copied |
| `.agents/templates/findings.md` | `62af2da98d962968931e027f672789408dd406ef5d0615a82a1d5117498d66f8` | `734c9dc` | copied |
| `.agents/templates/qa-report.md` | `0e2edfaa43b7324f80ea2d9f9432cd73f85871683b3672a473173d73a5545399` | `734c9dc` | copied |
| `.agents/workflows/openspec-delegation.md` | `dc6b3832c882842d2b26328d99fd47cecf8792246e44f1b309edcfd7209de629` | `734c9dc` | copied |
| `.claude/agents/code-analyzer.md` | `150679d7ea55b85132d56f839d3a0d19a5bba171a69dc279ba24384b8e039be0` | `734c9dc` | copied |
| `.claude/agents/developer.md` | `69b1b966b4d8d8d0b66e30d06af66387a0d8671cd2bba86a178c087d755fe196` | `734c9dc` | copied |
| `.claude/agents/qa.md` | `9dea9aa5cf20345f0339ba6941b629d2684491885eaa0df47014cd4284ffb633` | `734c9dc` | copied |
| `.claude/commands/opsx/apply.md` | `edbc3eb123db1de1421c72ca117378b9aaac9b866276b33cefba7af110f1fdd3` | `734c9dc` | listed |
| `.claude/commands/opsx/archive.md` | `7fc851f11ec9120889b34ec74ad3afe3af1da56a9a375957ffbc076e2b83c4b4` | `734c9dc` | listed |
| `.claude/commands/opsx/bulk-archive.md` | `4a71faec7173b915a5a6a07271c51fa365303a1957cebb8afb47afc9e1769048` | `734c9dc` | listed |
| `.claude/commands/opsx/continue.md` | `48e9b539c11ebf1eb01b9e170a18c78b95c9103d5282a0f158a4a86f08d47754` | `734c9dc` | listed |
| `.claude/commands/opsx/explore.md` | `00430ea52c82ba535ec111eef1e8e96bb442d75ea34b4e032e5f0cf467dc16c1` | `734c9dc` | listed |
| `.claude/commands/opsx/ff.md` | `e469bdf50846fa9c89cbf48f93980ae53ac2c2764a600db220ce34fca2dcd83b` | `734c9dc` | listed |
| `.claude/commands/opsx/new.md` | `c62afc397efe319eec0432dd8c3fd22502ce543d181e45c1baa8ab6f11cde6d7` | `734c9dc` | listed |
| `.claude/commands/opsx/onboard.md` | `e85c203168fe6b7ff2dd6b05dce376b7b51a4bb5ad341fd8d61619de052a8798` | `734c9dc` | listed |
| `.claude/commands/opsx/propose.md` | `6cb69de2ff28d549ca6a49b0783dcf8013fc33ee42b8962b89f61c65d01ff027` | `734c9dc` | listed |
| `.claude/commands/opsx/sync.md` | `a946e1a29b7421e1a6fd1fe1008f23c8b3739b8345f8487bbe1ffcf934fd0bec` | `734c9dc` | listed |
| `.claude/commands/opsx/update.md` | `ab2066155d0156d96d04563242a92896672b71e422d5935c1003043f821a6f2d` | `734c9dc` | listed |
| `.claude/commands/opsx/verify.md` | `9436ac3cab2ccfbe469d01d59215e715ef7f28d4187d8901a40c2ee01344223c` | `734c9dc` | listed |
| `.claude/skills/openspec-apply-change/SKILL.md` | `f35768125764ed64c428cd7c2cf8b94a3137d7b951cc71141d17e43f2d231219` | `734c9dc` | listed |
| `.claude/skills/openspec-archive-change/SKILL.md` | `9bd2d9f51514cbc4dc92afeae0e6e42f4d9743a115914c7210d1ce237a1e6846` | `734c9dc` | listed |
| `.claude/skills/openspec-bulk-archive-change/SKILL.md` | `a7ca5de5fdd259c12e6e3a1f889182bc666be5c8e3d4b77c3baa3d88c6abddbb` | `734c9dc` | listed |
| `.claude/skills/openspec-continue-change/SKILL.md` | `7a87ea57e2d65998ebd8e618d7721a9e48a07de24db4abb793192657a63051c4` | `734c9dc` | listed |
| `.claude/skills/openspec-explore/SKILL.md` | `4ad21330349c035f13e665fc1debcece02282c869a54ea7f28bdc6b6e11a6319` | `734c9dc` | listed |
| `.claude/skills/openspec-ff-change/SKILL.md` | `a91e27ac52623c70500d6d810137922c4263233b3f2f329b0f4928d7dd816099` | `734c9dc` | listed |
| `.claude/skills/openspec-new-change/SKILL.md` | `52382f0e22c21f718bec40bafa0896e8a92ae3cdf7a9740349c65c74e3f2da8f` | `734c9dc` | listed |
| `.claude/skills/openspec-onboard/SKILL.md` | `1bd725a290ac36eb3cb4a8a5e9121314d09d13ed54967c621e42e5ef337a3cf1` | `734c9dc` | listed |
| `.claude/skills/openspec-propose/SKILL.md` | `73274cc31b0a1f39cf0a819d74cf05ef3fb76cf59b52582bde253db626d5996e` | `734c9dc` | listed |
| `.claude/skills/openspec-sync-specs/SKILL.md` | `f5d42f3103f06df44d214a207f88a1c550c6a98d47b45a063d10e4bda947e287` | `734c9dc` | listed |
| `.claude/skills/openspec-update-change/SKILL.md` | `778e1ab7dc1fb6660693d08a1ed731c09a61e7cb1584a8252d4f5a0ed6dfb55f` | `734c9dc` | listed |
| `.claude/skills/openspec-verify-change/SKILL.md` | `0344e5451150c57b1dca7f083e9dff0a2f035b64276ae28890c0684e36777616` | `734c9dc` | listed |
| `.codex/agents/code-analyzer.toml` | `c7b4f969e4eac9975146f8b296ac3aebda00ebc6c41ea179f855266bc2b474f5` | `734c9dc` | copied |
| `.codex/agents/developer.toml` | `a73d7992881f6be121dd3f93d886831bc11759931501e9c61eed5c7008ab3df4` | `734c9dc` | copied |
| `.codex/agents/qa.toml` | `ad172b6735b8e05752eb1b9e39b64f93417f3c37a2c7bdcdae22461cd688a610` | `734c9dc` | copied |
| `AGENTS.md` | `451235ad33dd01bd8e96172f6e0124171ad6aac85d1afd1c4290c75d7216ab18` | `734c9dc` | copied |
| `README.md` | `4f4c099e503cd3f130c2877dc67bce5322a4f9a9671705574ad9fe439a6bd552` | `734c9dc` | copied |
| `docs/agent-workflow.md` | `bd3f5fca5a3a03a395cc9b3d678e6914ae9cb6faccbe1d1a55923728ff220dda` | `734c9dc` | copied |
| `openspec/config.yaml` | `2a791b0ccc50e2c2ebbb3ba28692a4ad0e4b6ab94ed2151375ac404d7056e89a` | `734c9dc` | copied |
| `openspec/specs/repository-agent-workflow/spec.md` | `c6d00eb1ac5923961e92027eae061119bcd3c21df6db7c47d63e86aceeb8288b` | `734c9dc` | copied |
| `scripts/review-identity.ps1` | `07702f03e804ab95c7d96d2d8ecb751fb66487aefabaec48ae87fcb87d7dc695` | `734c9dc` | copied |
