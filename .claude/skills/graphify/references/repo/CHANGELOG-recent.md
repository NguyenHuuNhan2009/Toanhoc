# Changelog

Full release notes with details on each version: [GitHub Releases](https://github.com/Graphify-Labs/graphify/releases)

## 0.9.124 (2026-11-30)

Extractor accuracy across Swift, Apex, Python, TypeScript and Bash, a new GitHub Actions surface, incremental-extraction correctness, and a batch of export/report hardening and performance work, landed from twenty-eight community pull requests. The Swift, Apex, Python, Bash and GitHub Actions changes alter extraction output, so the AST cache schema bumps (59 to 60) and those inputs re-extract on the first build after upgrading; everything else needs no rebuild.

### Features
- **yaml** GitHub Actions workflow `run:` steps are parsed as bash, so a step that invokes a repo script or `source`s a file gets the same call and import edges a real script would, with `${{ }}` expressions neutralized and non-bash shells, windows runners and composite default steps skipped (#5603, thanks @m3lonxd).
- **detect** Smarty `.tpl` templates are classified as documents (#5625, thanks @azizur100389).
- **html** the community legend remembers its drag and arrow-key order, persisted per page (#5624, thanks @azizur100389).
- **install** MiniMax Code is available as an install platform (#5642, thanks @SaladDay).

### Extractor fixes
- **swift** an identifier named like a declaration modifier (`prefix`, `open`, `public`) used in a switch case body is recovered instead of derailing the parse, limited to switch cases (#5641, thanks @Komorebi-GZM).
- **apex** a method return type carrying a dot (`Database.QueryLocator`) or a comma inside a generic (`Map<String, Object>`) is recognized (#5627, thanks @ayushcodes10).
- **typescript** a call resolves through a callable property typed via indexed access (`api.dispatch()` where `dispatch: Store['run']`), including optional-chain and inherited forms (#5604, thanks @m3lonxd); a call binds through an imported value reached by a scoped `const` alias, failing closed on reassignment and shadowing (#5614); and a call through a destructured method (`const { close } = owner; close()`) binds to the receiver type's member (#5612). Thanks @rvitaliy.
- **bash** a sourced script resolves a caller-defined variable base (`. "$ROOT/lib/x.sh"` where `$ROOT` is set by the sourcing script), fail-closed on unknown bases and `..` or out-of-root traversal (#5602, thanks @m3lonxd).
- **python** a function-local import inside a package `__init__.py` is no longer treated as a package re-export (#5647, thanks @debojyoti10CC).

### Resolution and incremental correctness
- **extract** co-indexed symlink aliases keep source identities distinct from their resolved targets (#5617, thanks @sdivyanshu90).
- **cache** same-file semantic edges with no attributed source are retained across cache round-trips (#5618, thanks @sdivyanshu90).
- **incremental** an unchanged importer of a deleted file is re-extracted so its unresolved placeholder matches a full build (#5638, thanks @Aadithya-kl); the unchanged importers of a changed JS/TS barrel re-resolve through it (#5636), and an importer's include on the salted id of an out-of-batch file is preserved (#5634). Thanks @0xkaushik-ai.

### Export, report and performance
- **export** null and non-numeric edge weights are handled in `to_canvas` (#5643), null or empty `_src`/`_tgt` markers are ignored in `to_cypher` (#5644), and duplicate reads and JSON parses of an existing `graph.json` are avoided in `to_json` (#5646); `_strip_diacritics` gains an ASCII fast path (#5619). Thanks @Gaurav-meena95.
- **report** missing or null corpus stats are handled in `report.generate` (#5645, thanks @Gaurav-meena95).
- **analyze** non-string labels and source files are handled safely in the node predicates (#5620, thanks @Gaurav-meena95).
- **cluster** `cluster()` uses an undirected view to avoid a full-graph deepcopy (#5621, thanks @Gaurav-meena95).

### CLI, docs and skills
- **cli** `clone`'s own help options are listed under `clone` rather than merge-graphs (#5629, thanks @ayushcodes10).
- **query** over-budget guidance works on document graphs, not only code graphs (#5628, thanks @azizur100389).
- **skill** Graphify is found in Windows Python launcher runtimes (#5623, thanks @azizur100389).
- **docs** excluding npm manifests in monorepos is documented (#5626, thanks @azizur100389).
- **tests** the JS-Liquid target-path comparison is portable across path separators (#5583, thanks @m3lonxd).

## 0.9.123 (2026-11-28)

TypeScript, C++ and Bash extractor accuracy, incremental-extraction correctness, several new surfaces (an import-cycles tool, native plugin manifests, sharded semantic cache), and robustness/perf work across thirty community pull requests. The TypeScript, C++ and Bash changes alter extraction output, so the AST cache schema bumps (58 to 59) and those inputs re-extract on the first build after upgrading; everything else needs no rebuild.

### Features
- **cli,mcp** import cycles are exposed via `graphify cycles` and an `import_cycles` MCP tool, reported shortest-first (#5513 thanks @Gaurav-meena95, ordering #5487 thanks @azizur100389).
- **plugins** native Claude Code and Codex plugin manifests are shipped (additive; a `sync_plugin_manifests.py` keeps the version pin in step) (#5509, thanks @Gaurav-meena95).
- **cache** semantic cache entries are sharded by hash prefix for faster lookup on large graphs; keys and values are unchanged (storage layout only, no rebuild) (#5503, thanks @azizur100389).
- **claude-cli** `GRAPHIFY_CLAUDE_CLI_ARGS` passes extra arguments through to Claude (#5502, thanks @azizur100389).
- **query** source paths can be excluded before traversal so excluded nodes neither seed nor bridge (#5598, thanks @azizur100389).

### Extractor fixes
- **typescript** a call binds through a declared-typed property receiver (`deps.port!.inspect()`) (#5586); a generic tagged-template call is recovered (#5591); a local callable value and a returned factory method are represented and resolved instead of mis-bound (#5594); and incremental extraction preserves calls resolved through JS/TS barrels (#5596). Thanks @rvitaliy.
- **cpp** the export-macro blanking no longer fires inside a comment or a string/char/raw-string literal, so a `// … class` comment before a definition no longer drops its return type and `references` edge (#5581, thanks @leninworld).
- **bash** resolution gains: a `$(fn)` substitution used as an argument or test is a call (#5561); a call after a keyword read as a command name is recovered (#5572); a nested function's `defines` edge comes from its own file (#5573); the `$(dirname "$0")/x.sh` script-dir idiom resolves by path, through a shell runner, and written inline in a `source` (#5560, #5562, #5575); and a script invoked through a tracked directory variable or an extensionless shebang-backed shell script resolves, fail-closed on unknown bases and `..` (#5564). Thanks @yashsaxena, @azizur100389; cross-library sibling-sourced-script calls resolve too (thanks @m3lonxd).
- **sections** exact non-section IDs are preserved and heading ambiguity is surfaced (#5485, thanks @azizur100389).

### Incremental extraction
- **extract** an unresolved dynamic `import()` target is kept out of the incremental prune, matching a full rebuild instead of dropping the node and its `dynamic_import` edge (#5544, thanks @poberherr).

### Correctness & robustness
- **analyze** import cycles return shortest-first and empty for `top_n <= 0`; `report.generate` tolerates null/non-numeric `confidence_score` (#5487/#5544... , #5587, thanks @azizur100389, @Gaurav-meena95).
- **obsidian** node summaries include incoming edges (#5488, thanks @azizur100389).
- **export** `to_cypher` coerces non-string IDs/labels, the Cypher exporter preserves parallel call sites, and export filename budgets stay in bytes below the floor (#5588, #5515, thanks @Gaurav-meena95, @Synvoya).
- **serve** null MCP tool arguments are handled safely (#5571, thanks @Gaurav-meena95).
- **prs** `gh` runs with the graph repo as cwd when `--repo` is omitted (#5535, thanks @ompatil1906).
- **test** the arrow-function fixture is isolated to fix an xdist race (#5489, thanks @azizur100389).

### Performance (output byte-identical)
- **serve** `_strip_diacritics` fast-paths ASCII (#5567); **export** `_cypher_escape` fast-paths clean ASCII (#5559). Thanks @Gaurav-meena95.

## 0.9.122 (2026-11-28)

A new Shopify/Liquid theme extractor, TypeScript and C++ extractor accuracy, incremental-extraction correctness (two silent-corruption/data-loss fixes), and a batch of robustness and performance work across sixteen community pull requests. The TypeScript, C++, Markdown and Shopify-theme changes alter extraction output, so the AST cache schema bumps (57 to 58) and those inputs re-extract on the first build after upgrading; everything else needs no rebuild.

### Features
- **shopify** a Shopify theme is turned into a graph: the Liquid extractor reads `.liquid` templates and their `render`/`include`/section references, `templates/*.json` wires sections to blocks, and CSS classes, settings, custom elements and metafields are linked. Pure-stdlib scanners (no new dependencies), gated to a theme root (`layout/theme.liquid`) so non-theme `.css`/`.json` files are unaffected (#5553, #5554, #5555, #5557, thanks @dalexhd).

### Extractor fixes
- **typescript** a named object type alias extracts its direct function-typed properties (`type Port = { cb: () => void }`) as members alongside method signatures, kept out of bare-call/module lookup (#5525, thanks @rvitaliy).
- **typescript** a call through a local `const` bound to an explicitly-typed parameter property (`const a = ports.authority; a.m()`) resolves to the property type's exact method, including through closures, fail-closed on unknown/ambiguous/reassigned receivers (#5529, thanks @rvitaliy).
- **cpp** an export/visibility macro leading a function or variable declaration (`MYLIB_API void f();`) is blanked (byte-length preserving) before parsing, so the declaration and the members after it are no longer dropped (#5550, thanks @Deepjyoti-Sarmah).
- **cpp** a `/* */` block comment inside a `#define` directive is blanked before parsing so it no longer derails the parse (#5551, thanks @leninworld).
- **markdown** a file's YAML frontmatter is folded into its AST cache key, so a frontmatter-only edit re-extracts instead of serving the stale body (#5480, thanks @sdivyanshu90).

### Incremental extraction
- **extract** `graphify extract` now re-extracts JS/TS code when a resolver input changes (a tsconfig alias can retarget an import even when importer bytes are identical), matching a full rebuild instead of leaving stale edges (#5533, thanks @rvitaliy).
- **extract** a no-op incremental extraction preserves existing manifest stamps, so an edit saved during the scan is still picked up on the next run instead of being silently dropped (#5531, thanks @rvitaliy).
- **extract** the saved graph is reused during incremental extraction (read once instead of three times) with byte-identical output (#5527, thanks @rvitaliy).

### Correctness & robustness
- **analyze** `god_nodes` and `surprising_connections` return empty for `top_n <= 0` instead of everything, and non-string node fields no longer crash (#5544, thanks @Gaurav-meena95).
- **serve** `_path_search_graph` handles mixed int/str node IDs instead of crashing (the serve-side companion to 0.9.121's `graph_diff` fix) (#5543, thanks @Gaurav-meena95).
- **build** malformed extraction field types are repaired or skipped with a warning instead of crashing assembly (#5539, thanks @sdivyanshu90).
- **export** the Cypher exporter preserves parallel call sites between the same pair instead of collapsing them to one Neo4j relationship (#5540, thanks @sdivyanshu90).
- **watch** a removed or moved directory subtree now triggers a rebuild so its stale nodes are pruned (#5479, thanks @sdivyanshu90).

### Performance (output byte-identical)
- **cluster** `_native_leiden` avoids a `G.copy()` deepcopy and a SubGraphView fallback, and `cohesion_score` avoids a per-call SubGraphView allocation (#5548, #5549, thanks @Gaurav-meena95).

## 0.9.121 (2026-11-26)

A large batch across community pull requests: extractor accuracy (C#, TypeScript, Rust, COBOL, Python), node-id and edge correctness on incremental rebuilds, a self-contained Canvas renderer for large graphs, and a wave of byte-identical performance work. The C#, TypeScript, Rust, COBOL and Python changes alter node/edge output, so the AST cache schema bumps (56 to 57) and those languages re-extract on the first build after upgrading; everything else needs no rebuild.

### Features
- **serve/viz** `graph.html` gains a self-contained Canvas 2D renderer for large graphs: above the vis-network comfort threshold (and within `--node-limit`/`GRAPHIFY_VIZ_NODE_LIMIT`) it emits a deterministic, community-packed Canvas view with viewport culling and sparse labels at low zoom, embedded as a base64 payload with no external scripts. Small graphs keep the existing vis-network output (#5521, thanks @GwungTz).

### Extractor fixes
- **csharp** a call through a namespace-qualified receiver (`Acme.Audio.Mixer.Instance.Play()`, `Acme.Audio.Mixer.Reset()`, or a `var m = Acme.Audio.Mixer.Instance; m.Play()` chain, plus null-conditional forms) resolves through the named type the same way the short name under `using` already did, binding the exact namespace and failing closed on an unknown or ambiguous path (#5473, thanks @aliyapici).
- **typescript** a named object type alias (`type Port = { read(): number }`, including an unqualified `Readonly<{...}>`) retains its method signatures as method nodes so a typed-receiver call resolves to them, while the signatures stay out of bare-call, static-call and module-symbol lookup (#5455, thanks @rvitaliy).
- **typescript** an extensionless import of a declaration file (`./types/api`, or a tsconfig `paths` alias) resolves to the adjacent `.d.ts`/`index.d.ts` instead of a sourceless stub, with a real implementation file still winning the guess (#5472, thanks @Deepjyoti-Sarmah).
- **rust** a `use` of a module path or a grouped `self` (`use krate::m::{self, X}`, `use crate::a::b`) resolves to the real module-file node (`m.rs`/`m/mod.rs`) instead of a sourceless bare-name stub, with external-crate paths still failing closed (#5398, thanks @Deepjyoti-Sarmah).
- **python** a function-local import's shadow climbs every enclosing function scope, so a bare call in a nested def is still shadowed by an outer function's import instead of falling back to a same-named module-level twin (#5421 follow-up, thanks @ayushcodes10).
- **cobol** a `PERFORM A THRU Z` links every paragraph in the range (not only the endpoints, and nothing outside it); a procedure copybook's own paragraphs and intra-copybook PERFORMs are extracted; and a `PERFORM` between a program and its copybook resolves cross-file, fail-closed on an unknown or ambiguous target (#5424, #5425, #5426, thanks @pavansystems).

### Correctness fixes
- **incremental** same-stem files (`math.c`/`math.h`, `index.ts`/`index.js`) keep the same node ids on a changed-files rebuild as on a full build: the colliding files are re-extracted together so disambiguation sees the whole group, and a deleted sibling drops its partner back to the bare id (#5464, thanks @0xkaushik-ai).
- **extract** the XAML code-behind class no longer keeps an absolute-checkout-path id (or duplicates) when only the `.xaml` file is re-extracted; out-of-batch source files are canonicalized in the id-remap (#5466, thanks @0xkaushik-ai).
- **extract** the decl/def fold's edge de-dup is scoped to the merged ids, so folding a header/impl pair no longer drops unrelated edges (a recursive self-call, or same-stem `.cu`/`.metal` member edges) order-dependently (#5468, thanks @0xkaushik-ai).
- **watch** the event path is resolved so a manual observer matches events under a symlinked root (#5498, thanks @madhusudanpatnaik).
- **build** a different-relation edge winner no longer inherits the replaced edge's `also_seen` and score (#5490, thanks @poberherr).
- **analyze** `graph_diff` handles mixed int/str node IDs and MultiGraph parallel edges instead of crashing or overwriting (#5512, thanks @Gaurav-meena95).
- **cargo** a member crate's `dependency.workspace = true` resolves inherited deps against the workspace manifest dir rather than the scan root (#5496, thanks @madhusudanpatnaik).
- **graphdb** a node with a null `file_type` or an edge with a null `relation` no longer crashes label/relation formatting (#5497, thanks @madhusudanpatnaik).

### Performance (output byte-identical)
- **build** per-file stems and alias work are cached with a sentinel map in `_alias_index`, and edge-endpoint suffixes are memoized per source_file (#5492, #5494, thanks @madhusudanpatnaik).
- **paths** large top-level JSON lists are written in C-encoded chunks for lower peak memory (#5493, thanks @madhusudanpatnaik).
- **report** edge and node scans are folded into single passes with a memoized `_real_node` (#5495, thanks @madhusudanpatnaik).
- **detect** ignore, symlink and paper checks are sped up (3000-char paper read, lexical relative-path containment, a POSIX non-symlink fastpath) (#5499, thanks @madhusudanpatnaik).
- **cluster** `score_all` is computed in a single O(|E|) pass without per-community SubGraphViews, and canonical edges are passed straight to native Leiden without rebuilding the stable graph (#5510 thanks @Gaurav-meena95, #5401 thanks @Max17190).
- **export** `to_graphml` fast-paths XML sanitization and cleans nodes/edges in one pass, and the NetworkX loader releases graph rows as it consumes them (#5511 thanks @Gaurav-meena95, #5434 thanks @Max17190).
- **callflow** archetype keywords are counted in one word-scan pass instead of a regex per keyword (#5433, thanks @Max17190).

## 0.9.120 (2026-11-25)

A batch of resolution, serve, export, clustering and performance fixes across nine community pull requests. The Python function-local-import change alters node/edge output, so the AST cache schema bumps (55 to 56) and Python re-extracts on the first build after upgrading; the other fixes need no rebuild.

- Feat: **serve** a new `affected` MCP tool reports the reverse-dependency blast radius of a symbol (what breaks if you change it), and `query_graph` gains an optional `seeds` argument to start a traversal from known nodes; both resolve a node by name, file path, or id the same way the CLI does (#5254, thanks @ArnabOPP; proposed by @ramarro123).
- Perf: **query** per-node search fields, degrees and the hub threshold, an integer-indexed adjacency for BFS/DFS, and rendered NODE lines are each computed once per loaded graph and reused by every later query, and document frequency is taken through the trigram index; query output is byte-identical (#5476, thanks @nothariharan).
- Fix: **python** a bare call inside a function whose name is bound by a function-local import (`from m import x`, `import x`) no longer binds to an unrelated same-named module-level definition in the same file; the import shadows the twin within that function only (#5427, thanks @ayushcodes10).
- Fix: **python** a function-local import no longer leaks its binding into a sibling function at the same scope, so a same-named call elsewhere in the file resolves to its own target rather than the imported one (#5436, thanks @ayushcodes10).
- Fix: **watch** the watcher test helper replaces the clock in `watch.py` only, instead of patching the process-wide `time.sleep`, which had broken the subprocess waits a rebuild performs and made the watch tests flaky under the parallel suite (#5444, thanks @Deepjyoti-Sarmah).
- Fix: **serve** an IPv6 bind host is bracketed in the printed streamable-HTTP URL (`http://[::1]:8080/mcp`), so the connection URL is valid (#5470, thanks @leninworld).
- Fix: **cluster** `cohesion_score` is bounded to [0.0, 1.0] on a MultiGraph or DiGraph by counting unique connected node pairs rather than parallel or reciprocal edges, so the density invariant holds (#5459, thanks @Gaurav-meena95).
- Fix: **export** the Cypher, GraphML and SVG exporters create missing destination parent directories (matching the other exporters), and the Cypher writer is atomic so an interrupted write cannot leave a truncated file (#5450, thanks @Gaurav-meena95).
- Fix: **export** the Obsidian, canvas, Cypher and SVG exporters tolerate a node whose label is null or non-string instead of crashing (#5457, thanks @Gaurav-meena95).

## 0.9.119 (2026-11-24)

A fix for a core-install regression in 0.9.118, plus a batch of resolution, extractor, export and performance fixes across ten community pull requests. The Python, Go and COBOL changes alter node/edge output, so the AST cache schema bumps (53 to 55) and those languages re-extract on the first build after upgrading; the other fixes need no rebuild.

- Fix: **serve** graph commands (`query`, `path`, `explain`, `affected`, `benchmark`) run again on a core install without the `[mcp]` extra. 0.9.118 imported `anyio` (an mcp-extra-only dependency) at the top of `graphify/serve.py`, so loading it raised `ModuleNotFoundError` for those commands; the import is moved back inside the MCP server path where `anyio` is always present (#5320, thanks @Deepjyoti-Sarmah).
- Fix: **python** a call to a name that a lambda parameter shadows no longer binds to a module-level definition inside the lambda body; the shadow is scoped to the lambda body only, so a genuine outer call elsewhere still resolves (#5417, thanks @melhusl-hs).
- Fix: **python** a call made through a function parameter (the enclosing function's own parameter, or one captured from an outer function) is likewise no longer bound to a module-level definition of that name; the parameter is a runtime callback whose target is unknown (#5418, thanks @Deepjyoti-Sarmah).
- Fix: **go** a local variable that shadows an imported package name resolves as a local receiver, not the package, so its member calls bind to the local's type; the shadow is lexically scoped and an unknown local fails closed rather than falling back to a package call (#5409, thanks @sdivyanshu90).
- Fix: **go** a type declared across sibling files in a package folds to one node per directory even when a same-named package exists elsewhere, so its member calls resolve instead of being dropped as ambiguous; the two same-named packages stay distinct (#5304 follow-up, thanks @PravalVerma).
- Fix: **cobol** a `GO TO` now emits a `calls` edge to the paragraph it jumps to (including each target of `GO TO ... DEPENDING ON`), so a paragraph reached only by a jump is no longer orphaned; an unknown target fails closed (#5423, thanks @pavansystems).
- Fix: **wiki** article bodies link cross-references by node ID rather than label, so two nodes sharing a label link to their own articles instead of collapsing onto the first-registered one; the link text stays the human-readable label (thanks @azizur100389).
- Fix: **affected** the reverse traversal on an undirected graph walks incident edges instead of scanning the whole edge list, fixing a dropped-orientation bug (it returned nothing on an annotated undirected graph) and turning an O(edges) step into O(degree); the directed path that the CLI always uses is unchanged (#5437, thanks @Gaurav-meena95).
- Perf: **query** a CLI full-graph scan skips query terms that are provably absent from the corpus (no trigram present), so a long question no longer wastes time scoring terms that can match nothing; query results are byte-identical (#5429, thanks @Max17190).
- Perf: **build** file-label disambiguation for shared basenames is computed with a suffix counter instead of per-file all-pairs comparison, turning an O(files²) step into a near-linear one (~260x on a 2,000-file collision) with byte-identical labels (thanks @Gaurav-meena95).

## 0.9.118 (2026-11-23)

A batch of extractor, resolution, serve, export, clustering and reporting fixes across fourteen community pull requests. The Objective-C, C and C# changes alter node/edge output, so the AST cache schema bumps (51 to 53) and the first build after upgrading re-extracts the affected languages; the other fixes need no rebuild.

- Fix: **csharp** a local, parameter or field named `partial`, `required`, `async`, `nint`, `nuint` or `with` (contextual keywords) that tree-sitter-c-sharp mis-parses where a statement starts with it no longer derails the file; it is rewritten to its verbatim `@name` form before parsing (byte-length preserving), so the enclosing type and the members after it are kept instead of being silently dropped (#5043, thanks @ThatAblaze).
- Fix: **c** a call through a struct function-pointer field (`ops->run()`, `ops.run()`) no longer fabricates a `calls` edge to a same-named free function; the field name is no evidence of the pointer's runtime target, so the guess is dropped. A plain direct call still resolves (#5410, thanks @sdivyanshu90).
- Fix: **objc** an Objective-C method whose name folds onto a sibling's id within one `@interface`/`@implementation`/`@protocol` (a leading/trailing `_` as in `-setup`/`-_setup`, or a case-only difference) gets its own salted node id instead of overwriting it; the declaration and definition of one method still share a single node (#5390, thanks @ayushcodes10).
- Fix: **go** a struct field's owner type is scoped to its own package, so a field of a type whose name is declared in two packages binds to the right one and its member calls resolve instead of being dropped as ambiguous (#5408, thanks @azizur100389).
- Fix: **extract** a Svelte import that comes through an `export *` barrel now resolves to the real defining module, matching plain `.ts`. The cross-file resolver was masking `.vue` but not `.svelte`, so the Svelte `<script>` imports were lost to a template parse error; chained barrels resolve and ambiguous re-exports fail closed. Run `graphify extract . --force` once to repair an already-cached graph (#5403, thanks @Max17190).
- Fix: **extract** audio and video files that are detected but not extracted (headless extract has no transcription step) are now reported in the summary instead of silently vanishing, matching the other skip notices; no nodes are fabricated for them (#5076, thanks @ayushcodes10).
- Fix: **sections** `get_section`'s retry no longer reuses the full graph's trigram search index. The retry ran against a networkx subgraph view whose `.graph` dict is the same object serve caches the index on, so the retry searched stale, out-of-section ids and raised `KeyError`; the retry view now gets its own graph metadata, which also removes a shared-graph index-corruption hazard for concurrent serve callers (#5385, thanks @Deepjyoti-Sarmah).
- Fix: **serve** the MCP server loads `graph.json` off the event loop, so a large graph reload no longer blocks concurrent requests; a request during a reload is served the current graph and a corrupt reload leaves the old graph intact (#5371, thanks @Deepjyoti-Sarmah).
- Fix: **update** a clustered `GRAPH_REPORT.md` that is deleted while the graph is otherwise unchanged is regenerated instead of being skipped by the no-change gate; the graph itself is left byte-identical (restored from the partition cache) so there is no needless rebuild (#5402, thanks @Max17190).
- Fix: **query** image nodes are demoted in seed scoring alongside documents and papers, so a caption-rich image no longer out-seeds real code for a query whose terms it happens to repeat (#445, thanks @ayushcodes10).
- Fix: **export** export filenames honor the target filesystem's `NAME_MAX` (probed via `pathconf`, not assumed to be 255), so `graphify export obsidian/wiki/canvas` no longer aborts with `ENAMETOOLONG` on filesystems that report a lower limit such as eCryptfs (143); long names are truncated with a hash suffix and internal links use the shortened names (#2109, thanks @Synvoya).
- Fix: **wiki** directed-graph exports now include incoming edges, so a community audit no longer under-reports confidence (an incoming AMBIGUOUS edge could be invisible while the page read "EXTRACTED 100%"). On god-node pages incoming edges are marked `(incoming)` so a relation like `calls` is not read backwards (#5369, thanks @sdivyanshu90).
- Fix: **config** `.graphifyrc` now parses `demote_docs` / `query_demote_docs`, so a project can set doc demotion in the rcfile instead of only via the CLI flag; an explicit flag still overrides it (#5290, thanks @debojyoti10CC).
- Perf: **cluster** community-overlap counting during a rebuild is computed from shared nodes in one pass instead of intersecting every pair of communities, turning an O(communities squared) step into a linear one with byte-identical results (#5382, thanks @Max17190).

## 0.9.115 (2026-11-21)

A security fix for a forced-SMB-authentication issue on Windows (GHSA-g6c9-j4vm-mwq4), plus a batch of extractor, resolution and incremental-update fixes. The extractor fixes that change output share one AST cache schema bump (50 to 51), so the first build after upgrading re-extracts the affected languages.

- Security: **extract/detect** indexing a repository no longer stats a corpus-chosen path that resolves outside the scan root. A `.sh` file's `source` line or script invocation (`source \\host\share\x`, `source //host/share/x`, `python3 //host/share/x.py`) and a `.git` file naming a UNC `gitdir:`/`commondir` previously made the OS resolve the attacker-chosen path; on Windows that coerces outbound SMB authentication to the named host and leaks a NetNTLMv2 response, on default offline settings with no API key or LLM call. Each probe is now gated: a corpus path is resolved and stat-ed only when it stays within the scan root, and a UNC path is refused before it is ever resolved. Legitimate in-tree `source` lines and local linked-worktree/submodule `.git` files are unaffected. The bash extractor drops the out-of-tree edges it used to emit, so the AST cache schema is bumped and bash files re-extract on the first build after upgrading. Same class as the earlier GHSA-pcc4-rvhr-2pr8, different sink (GHSA-g6c9-j4vm-mwq4, thanks @Torch4084).
- Fix: **path** `graphify path` (and the MCP `shortest_path` tool) resolves an exact node id before tier matching, so an id that tokenizes the same as another node's label is no longer refused as ambiguous (#5367, thanks @Arav-Arun).
- Fix: **python** an unresolved cross-file call through an explicit `from ... import ...` is constrained to the imported name and module, so an external import no longer binds to an unrelated same-named repository symbol and an alias cannot acquire a second target named after the alias (#5229, thanks @Arav-Arun).
- Fix: **rust** an impl-block method, associated const or static whose name folds onto a sibling's id (`fn foo`/`fn _foo`, `fn e`/`fn E`) gets a distinct salted node id instead of overwriting it, matching the salting already done elsewhere (#5380, thanks @ayushcodes10).
- Fix: **csharp** a call through a static member of a type (`Audio.Instance.Click()`, `Audio.Instance?.Click()`, or `var a = Audio.Instance; a.Click()`) resolves through the member's declared type instead of being dropped; it fails closed on an unknown or ambiguous type (#5376, thanks @ArnabOPP).
- Fix: **php** member calls resolve in files remapped to PHP (for example `.inc` via `.graphifyrc`) and through the `inherits`/trait chain (nearest level wins, ties fail closed), and every call site to one callee is kept (the build folds repeats into `also_seen`) (#5362, thanks @livingforelvis).
- Fix: **watch** a hook/incremental rebuild reconciles persisted sources against the current corpus even when no changed file is eligible for extraction, so a corpus-only change (a destination-only rename, or an in-scope `.graphifyignore`/`.gitignore` edit) no longer leaves the graph stale (#5331, thanks @sdivyanshu90).
- Fix: **update** an oversized JSON file is reported as skipped rather than failed, so it is stamped and a genuinely unchanged `graphify update` short-circuits at the early no-change gate instead of re-running extraction (#5131, thanks @madhusudanpatnaik).

## 0.9.114 (2026-11-20)

Performance work on the extract/build/update pipeline, plus a batch of extractor and build fixes. Every entry marked Perf preserves graph output exactly (byte-identical); the extractor fixes change output and share one AST cache schema bump (see the note at the end).

- Perf: **ids** `normalize_id` gets an ASCII fast-path, pre-compiled regexes and an LRU cache, so the common (ASCII, repeated) identifier case skips the Unicode normalization loop. ~1.26x on the compute path and a large win on repeated ids, which recurs heavily across a corpus.
- Perf: **cache** `save_cached` builds the portable on-disk payload copy-on-write instead of `copy.deepcopy`-ing every per-file result; ~20% faster on the cache-write transform, scaling with per-file graph size. The input is never mutated and the on-disk bytes are identical.
- Perf: **extract** each source file is read from disk once (the key hash and the parse share one buffer) instead of twice on a cold build, and the tree-sitter `Parser` is reused per language within a worker instead of rebuilt per file (file reads roughly halved on the worker path).
- Perf: **extract** the cross-file resolution finalize builds its shared node/edge indexes in a few fused passes instead of ~6 independent full scans of the graph; ~15% faster on the finalize stage.
- Perf: **watch** the no-change topology comparison uses an order-independent content hash computed in one pass instead of sorting and re-serializing the whole graph; ~1.4x on that compare.
- Perf: **cluster** the community partition is cached by a topology hash and reused when the graph is unchanged (~9x on a cluster cache hit), and the deterministic edge-sort key drops a per-edge `json.dumps` in favour of a cheap tuple key (identical ordering).
- Perf: **analyze** `suggest_questions`' betweenness centrality now runs a flat-array Brandes implementation instead of networkx's dict-based one, with bit-for-bit identical scores; ~2.6x faster, growing with graph size (#5303, thanks @Max17190).
- Perf: **watch** each preserved source path is rebased once per incremental update instead of recomputed per node and edge; the update output is byte-identical (#5322, thanks @Max17190).
- Fix: **java** a field or class annotated with Lombok `@Getter` gets the synthesized `getX()`/`isX()` getter node javac sees, so `obj.getX()` resolves to it; boolean fields use `isX`, `@Getter(AccessLevel.NONE)` is respected, a hand-written getter is not duplicated, and a non-Lombok `@Getter` is ignored (#5148, thanks @Deepjyoti-Sarmah).
- Fix: **kotlin** a member call on a receiver with a declared type (parameter, property, `val x: T`, or `val x = T()`) binds to that type's method across files instead of the last same-named method in the file, and interface calls dispatch to their implementers; an ambiguous or unknown receiver fails closed (#5355, thanks @xiongjianxu).
- Fix: **sql** a PostgreSQL PL/pgSQL routine body that the grammar only parses through ERROR recovery (`RETURN QUERY SELECT ... FROM t`) has its table reads recovered as `reads_from` edges instead of dropped (#5349, thanks @Deepjyoti-Sarmah).
- Fix: **build** when an AST-extracted edge and a semantic (LLM) copy of the same edge tie, the deterministic EXTRACTED edge is kept, so a later docs `--update` no longer deletes a code edge that a semantic copy had overwritten (#5334, thanks @Ildar-gn).
- Fix: **sql** a T-SQL procedure whose header the grammar only partly parses (tree-sitter-sql 0.3.12+ misreads the name, absorbing unparenthesised params or a `""`/`]]` escape) yields a single routine node instead of a duplicate under the misread id; a real routine sharing the misread's line is kept (#5236, thanks @Deepjyoti-Sarmah).
- Fix: **vbnet** a method declared after a multi-line string literal is no longer dropped: the file is reparsed with multi-line strings flattened to a line-preserving placeholder first, so an unterminated string on one line no longer swallows the rest of the class; single-line files are parsed unchanged (#5320, thanks @Deepjyoti-Sarmah).
- Fix: **cpp** a `std::`-qualified type (`std::chrono::seconds`, `std::vector<T>`) is no longer rewired onto a same-named project symbol; the std reference gets its own sourceless stub the corpus rewire skips, while the std type's template arguments still resolve to the project's own types (#5219, thanks @deba2k5).
- Fix: **python** a plain `import mod` where `mod` sits on a `sys.path.insert(...)` directory (a non-package script dir) now binds `mod.func()` to the `func` function node, matched to the unique file on that path and failing closed on ambiguity or a stdlib name; a `calls` edge is no longer aliased onto a file node (#5253, thanks @madhusudanpatnaik).
- Fix: **serve** a query that filters on the `call` relation now keeps cross-repo `calls` edges (written as `relation=calls, context=cross_repo`), which were silently dropped by the context-only filter (#5257, thanks @LHopitalOne).
- Fix: **build** a member's structural `method`/`contains` edge to its owner is kept over an opposite-direction member-usage edge (a method reading its class's own static property or constant), so the member no longer vanishes from the type's walk; non-usage relations (inherits/implements) keep the existing rule (#2391, thanks @livingforelvis).

The AST cache schema is bumped to 50; warm caches re-run the affected Kotlin, Java, SQL, VB.NET, C++ and Python (sys.path import) extractions.

## 0.9.113 (2026-11-19)

- Change: **packaging** the minimum Python is now 3.11.5 (was 3.11), and soupsieve is pinned to 4.1.1 for every interpreter. soupsieve's patched releases require 3.11.5, so raising the floor clears the open soupsieve advisories (ReDoS and recursion/polynomial-DoS in the CSS selector parser, reached transitively through beautifulsoup4 in the optional `svg`/`all`/`pdf` extras). Installs on Python 3.11.0-3.11.4 keep resolving to 0.9.112; everyone on 3.11.5 and up is unaffected (#5301, thanks @TPAteeq).
- Fix: **ruby** methods of one class or module whose names differ only by a leading/trailing `_` or by case (`_read_attribute`/`read_attribute`, `_where!`/`where!`), including those in a `class << self`, get distinct node ids instead of one swallowing the other (#5292, thanks @rohit-jsfreaky).
- Fix: **lua** table-field functions whose names differ only by a leading/trailing `_` (`M._load`/`M.load`, `Runner:_start`/`Runner:start`) get distinct node ids; `M.f`/`M:f` still name one field (#5294, thanks @rohit-jsfreaky).
- Fix: **scala** members whose names differ only by a leading `_`, a `_=` setter suffix, or case (`_enter`/`enter`, `size`/`size_=`, `forEach`/`foreach`), including across a class and its companion object, get distinct node ids (#5296, thanks @rohit-jsfreaky).
- Fix: **elixir** defs whose names differ only by a leading/trailing `_`, a `!`/`?` suffix, or case (`_name`/`name`, `get`/`get!`, `__schema__`/`schema`) get distinct node ids, so a `get!` call no longer lands on `get` (#5298, thanks @rohit-jsfreaky).
- Fix: **rust** a prelude trait's type argument (`Celsius` in `impl From<Celsius>` or a `T: Into<Celsius>` bound) is read as a generic-argument reference instead of being mistaken for the trait itself, so it no longer emits a wrong `implements`/`inherits` edge (#5332, thanks @azeemshaik025).
- Fix: **go** a member call is kept when another package in the corpus names a sibling-file type: the colliding sourceless stub is moved to its own id instead of salting the real declaration and orphaning its method edges, which had dropped the call (#5304, thanks @Yi-111-a).
- Fix: **ruby** a method written inline after an access modifier (`private def validate`, `private_class_method def self.audit`) keeps its membership of the enclosing class instead of being emitted as a file-level function, so calls to it resolve to the method (#5310, thanks @Synvoya).
- Fix: **swift** a call that is the last operand of an operator expression (`base + bonus()`, `!isEmpty()`), which the grammar parses as the callee, is extracted instead of dropped (#5311, thanks @Synvoya).
- Fix: **kotlin** a call under a prefix operator (`!isReady()`, `-compute()`) is extracted instead of dropped, including stacked prefixes and `!obj.ready()` (#5312, thanks @Synvoya).
- Fix: **vbnet** a parameter with a default value is counted as Optional regardless of modifier order (`ByVal Optional x As Integer = 0`, `ByRef Optional ...`), so method arity and overload resolution are correct (#5320, thanks @Deepjyoti-Sarmah).
- Fix: **cpp** include identities are kept when the AST cache is on another drive than the source (a Windows cross-drive case where `os.path.relpath` raised and every file got an empty key), so declaration/definition folding still works; the normal same-drive path is unchanged (#5145, thanks @Ayushraj06-bit).
- Fix: **llm** label-generation retries keep a 512-token output floor, so the single-community recovery pass is no longer starved below the batch it is recovering from; an explicit `GRAPHIFY_MAX_OUTPUT_TOKENS` still overrides (#2086, thanks @Synvoya).
- Fix: **ruby** an `include`/`prepend`/`extend` of a module written inside a `class << self` block emits its `mixes_in` edge, instead of being missed because only direct class-body statements were scanned (#5317, thanks @Synvoya).
- Fix: **python** a class with a parameterized base (`class C(Base[T])`, `class D(Mapping[str, int])`) emits the `inherits` edge to the base type and is walked for inherited-method calls, instead of being dropped and marked opaque; a nested generic argument, a call base, and `mod.Base[T]` are still not treated as parents (#5318, thanks @Synvoya).
- Fix: **tsconfig** a `tsconfig.json` `extends` and exact `compilerOptions.paths` mapping resolve to the real scanned config/file they name rather than a dangling stub; a non-corpus package extends, a wildcard path, and a circular extends fail closed (#5223, thanks @Deepjyoti-Sarmah).
- Fix: **cpp** an unreachable class forward declaration (one no include path reaches) no longer blocks the fold of a member's declaration into its out-of-line definition; genuinely ambiguous cases (a template or a second definition) still stay separate (#5337, thanks @winesoft-namjin-yun).
- Fix: **extract** an import that targets a header involved in an id collision is no longer unconditionally repointed to the header variant: the repoint is gated by the importing file's language family, so a Python `import foo` beside a colliding `foo.h`/`foo.py` keeps its edge to `foo.py` instead of being dropped as cross-language (#5328, thanks @sdivyanshu90).
- Fix: **serve** a query that is an exact node id resolves straight to that node instead of being out-ranked by a different node that shares its tokenized source path (#5343, thanks @Ayushraj06-bit).

The AST cache schema is bumped to 49; warm caches re-run the affected Ruby, Lua, Scala, Elixir, Rust, Swift, Kotlin, VB.NET, Python and TypeScript-config extractions.

## 0.9.112 (2026-11-17)

- Docs: **python** the README, its translations, CONTRIBUTING, RELEASING, the bug-report template and the ruff/pyright targets now state Python 3.11 as the minimum, matching the floor that shipped in 0.9.111 (#5238, thanks @Deepanshu-Mehta; @Max17190 sent the same fix in #5237).
- Docs: **links** the Always-on setup link in the README and all translations points straight at docs.graphify.com/open-source/vibe-coding instead of going through a redirect from the old guides/always-on path (#5261, thanks @SyedFahad7).
- Fix: **java** each overloaded method gets its own node keyed by arity and erased signature, instead of all overloads collapsing into one node that dropped members and misrouted calls; `affected` override-matching is now arity-aware so a split `run(int)` is not tied to a supertype `run()` by label, and cross-repo and generic-method overloads are handled too (#5251, thanks @deba2k5). Same-arity, type-only-distinct overloads still bind to the first declared one (mirroring the C# precedent #4584); literal-argument-type dispatch is a follow-up. Overloaded constructors still share one node.
- Fix: **go** a bare receiver type (`func (s Service) m()`) resolves to its own package's type instead of being matched against every same-named type in the corpus, so two packages each declaring a `Service` keep their own member-call edges rather than both losing them to an ambiguity bail (#5242, thanks @ayushcodes10).
- Fix: **rust** a `use crate::...` import resolves inside its own crate instead of leaking across crate boundaries to another crate's same-named item in a multi-crate workspace; a single-crate `crate::` import still resolves as before (#5240, thanks @Max17190).
- Fix: **js** a `this.x = function (params) {...}` member no longer fabricates a false `indirect_call` when one of its parameters shadows a same-named corpus function used in argument position; its own params and names captured from the enclosing scope are treated as local bindings, while a genuinely unbound name still resolves (#5241, thanks @Max17190).
- Fix: **c** a directory-qualified angle include (`#include <dir/header.h>`) resolves to the matching local file, and standard-library headers (`<stdio.h>`, `<functional>`) are kept off the alias index so a same-named project file is not healed onto them; a local header that shares a directory-qualified name still resolves (#5218, thanks @Yi-111-a).
- Fix: **sql** a table named with non-ASCII letters that the grammar collapses to a bare `_` no longer mints a node with an empty id or an edge to an empty id; the bogus edge is dropped instead (#5250, thanks @grbr2010).
- Fix: **dedup** a prefix-derived word is kept apart from its base word, so antonym and prefixed pairs (`synchronous`/`asynchronous`, `cyclic`/`acyclic`, `reload`/`load`) no longer fold together through the fuzzy label merge, while genuine inflections like `handler`/`handlers` still merge (#5239, thanks @Deepanshu-Mehta).
- Fix: **build** the cross-language edge guard's family table no longer drifts from the extractor's: 37 extensions that had no family entry (so a coincidental cross-language name collision was never dropped) are reconciled, and a test fails CI if the two tables diverge again (#5247, thanks @Yi-111-a).
- Fix: **install** `graphify claude install` writes its section to the file Claude Code actually reads. Claude Code reads a project's `AGENTS.md` only when no `CLAUDE.md` (`CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md`) exists in the project or any directory above it, so creating a `CLAUDE.md` beside an `AGENTS.md` silently hid that `AGENTS.md` from Claude Code. The install now targets an existing `CLAUDE.md`/`.claude/CLAUDE.md` if present, else an existing `AGENTS.md`/`.claude/AGENTS.md`, else a new `CLAUDE.md` as before; uninstall is symmetric (#5277, thanks @andrebrait).
- Fix: **install** `graphify install` refuses to overwrite an existing Kilo config it cannot parse, instead of silently replacing it with a graphify-only file and losing the user's settings; a valid or missing config still merges as before (#5265, thanks @divya0795).
- Fix: **analyze** two-file import cycles are listed before the enumeration cap fills, so on a graph with many longer cycles the tightest (mutual two-file) cycles are no longer dropped; the listing is also now deterministic across runs (#5267, thanks @divya0795).
- Fix: **extract** the net-shrink guard is not armed for a source that has nothing to protect (one that never produced any saved nodes, e.g. a file whose optional grammar extra is not installed), so such a source no longer blocks a later extract that legitimately shrinks the graph; a source that did have saved records still arms the guard (#5245, thanks @ayushcodes10).
- Fix: **build** folding a Markdown document twin preserves the survivor's structure: a real heading node is no longer mistaken for the page's semantic twin and the page node (with its frontmatter and `contains` edges) is kept, while genuine semantic twins still fold (#5272, thanks @sdivyanshu90).
- Fix: **build** symlinked corpus aliases are pruned independently: excluding or deleting one symlink alias no longer also drops its target or a sibling alias that resolves to the same file, because prune matching now keys on the corpus path rather than the resolved physical target (#5273, thanks @sdivyanshu90).
- Fix: **pascal** a unit the tree-sitter grammar cannot parse end to end (for example one with an escaped SQL string literal) is recovered through a byte-length-preserving masked retry, instead of yielding no nodes; the retry runs only when the normal parse errored and is accepted only if strictly healthier, so units that already parse are unchanged (#5264, thanks @patrykseksymfonia).
- Fix: **pascal** a base class resolves to its real declaration in the unit it is declared in, instead of a stub matched by filename convention, so the `inherits` edge and the inherited calls through it resolve across files (#5280, thanks @patrykseksymfonia).
- Fix: **pascal** a call through a global object variable (`DM.Open`, the Delphi data-module idiom) resolves to the variable's type member: the extractor records unit-level globals, per-class fields and per-routine shadows, and resolution binds the qualified call fail-closed through the uses-clause, leaving it unresolved when a field, local or array-typed global shadows the name (#3101, thanks @patrykseksymfonia).
- Feat: **delphi** a form (`.dfm`/`.lfm`) is linked to the unit that implements it: the form class and each `OnClick = Handler` stub get an INFERRED `references` edge to the real class and method in the sibling `.pas`, paired by base name and a unique class/method lookup (#5281, thanks @patrykseksymfonia).

The AST cache schema is bumped to 48; warm caches re-run the affected Go, Java, JS/TS, C/C++, SQL and Pascal extractions.

## 0.9.111 (2026-11-15)

- Change: **packaging** the minimum Python is now 3.11 (was 3.10). Python 3.10 reached end of life in October 2026, and the patched releases of our optional and transitive dependencies no longer ship wheels for it. Raising the floor lets the lockfile move to those patched versions. Installs on Python 3.10 keep resolving to 0.9.110, the last 3.10-compatible release; everyone on 3.11 and up is unaffected.
- Security: **deps** with 3.10 dropped, the committed lockfile resolves Pillow 13.0.0, filelock 4.2.4 and opentelemetry-api 1.45.2 for every supported interpreter, clearing the open Dependabot advisories against the older pins (Pillow is only pulled in by the optional `svg`/`all` extras, not the core install). This is a dependency and packaging change only; there is no change to extraction behaviour and the AST cache schema is unchanged.
- Test: **skill** the backtick-substitution runtime tests now skip on bash older than 4.1 instead of running, since they capture `set -x` output through `BASH_XTRACEFD` (added in 4.1) and the trace file stays empty on the bash 3.2 that macOS ships, which both failed the unknown-command control and let the "nothing ran" assertion pass vacuously.

## 0.9.110 (2026-11-15)

- Fix: **python** a call through an aliased import (`from mod import foo as bar; bar()`) is linked from inside a method body and from a decorated function or class def, not just at module level (#5214, thanks @hementhu).
- Fix: **go** a type's methods declared in an internal `_test.go` file (same `package foo`) fold into the type's package node instead of splitting it and dropping its method-call edges; an external `package foo_test` stays separate (#5209, thanks @Yi-111-a).
- Fix: **js** a name bound in an enclosing scope and captured into a tracked nested closure no longer fabricates a false `indirect_call` to a same-named corpus function; a genuinely unbound name still resolves (#5217, thanks @Sidreyas).
- Fix: **sql** a T-SQL procedure that parses structurally (rather than through ERROR recovery) keeps its INSERT/UPDATE/DELETE/SELECT INTO writes, and session temp objects (`#t`, `##t`, `@t`) are skipped (#5146, thanks @sunhouy).
- Fix: **sql** an Oracle `CREATE PACKAGE`/`PACKAGE BODY`'s member procedures and functions, and their table reads and writes, are recovered instead of yielding only a file node (#5168, thanks @JaynouOliver).
- Test: **llm** cover non-fragment array siblings and fragment-less arrays in the single-element-array unwrap (#5192 follow-up, thanks @rohanb123).
- Fix: **extract** nested types get owner-qualified node ids, so same-named nested types under different owners (`Left.Builder` / `Right.Builder`) no longer collapse into one node, and a qualified call (`Outer.Inner.m()`, `Outer::Inner::m()`) resolves through the owner chain; affects C#, Java, Scala, C++ and TypeScript (#5185, thanks @y-src).
- Fix: **query** a markdown heading can be read as its whole section body (the new `graphify section "<heading>"` command and `get_section` MCP tool), derived from the source file at read time, so the graph and cache are unchanged; paths outside the project are refused (#5166, thanks @nothariharan).
- Perf: **resolution** Python parse trees are no longer memoized across resolution passes, cutting peak memory by ~1.6-2 GB on mid-size repos (and ~70% on large ones) in exchange for a small re-parse cost on repos under ~2000 files; graph output is byte-identical (thanks @rohit-jsfreaky).

The AST cache schema is bumped to 47; warm caches re-run the affected JS/TS, SQL and nested-type (C#, Java, Scala, C++, TS) extractions.

## 0.9.109 (2026-11-13)

- Fix: **csharp** a non-UTF-8 source file (Windows-1252/UTF-16) that contains a preprocessor directive is decoded before the directive is blanked, so a non-ASCII identifier is no longer cut short and later members are no longer dropped (#5194, thanks @JensD-git).
- Fix: **csharp** an explicit interface implementation (`void IFoo.Bar()`) is kept out of overload binding and gets its own node, so it no longer collapses with a public `Bar` overload, and calls dispatch to the correct member (#5193, thanks @JensD-git).
- Fix: **ids** members or functions of one scope whose names differ only by a leading/trailing `_`, or only by case, get distinct node ids instead of one swallowing the other, now in Kotlin (#5206), Swift (#5204), Dart (#5200) and C++ (including a constructor `Foo` vs destructor `~Foo`, and a trailing-underscore `name_`, #5202); a unique public name keeps the plain id and the twins are salted, as already done for Python, C#, Java and PHP (thanks @rohit-jsfreaky).
- Fix: **llm** when a per-chunk callback raises during parallel extraction, the remaining queued chunks are cancelled instead of continuing to run, so a failed run stops promptly without wasted model calls (#5187, thanks @MaxWang007).
- Fix: **extract** a per-file AST failure during an incremental build preserves the source's last good AST records instead of deleting them, marks the run incomplete, and clears the file's manifest hash so the next run re-attempts it (#5191, thanks @sdivyanshu90).
- Fix: **llm** a response carrying two or more independent graph fragments (or a multi-element array) is rejected and retried instead of caching only the first as if complete; a single object, or a single-element array wrapping one valid fragment, is still accepted (#5192, thanks @sdivyanshu90).
- Fix: **extract** under a symlinked scan root, an in-root file keeps its repo-relative `source_file` instead of collapsing to a bare basename (which merged distinct files into one and emptied the graph); only the parent is resolved, so a file symlink that #2832 keeps distinct still is (#4624, thanks @maruf-asterbyte).
- Fix: **extract** a variadic parameter references its element type (`xs ...T` in Go, `T... xs` in Java, `params T[]` in C#, `T*` in Scala, `...$xs` in PHP), instead of emitting no type edge (#4638, thanks @madhusudanpatnaik).
- Fix: **dart** a legacy typedef that returns a function type (`typedef int Function(int) Make();`) is named by its own declared name instead of by `Function` (#4641, thanks @madhusudanpatnaik).
- Fix: **skill** a file a semantic subagent dispatched but never reported a coverage entry for is treated as unread and re-dispatched, instead of being cached and stamped complete from nodes guessed off its name; the subagent prompt now asks for a coverage entry (0 = never opened) for every file (#2225, thanks @Kalessin-Roke).

The AST cache schema is bumped to 46; warm caches re-run the affected C#, Kotlin, Swift, Dart, C++, Go, Java, Scala and PHP extractions.

## 0.9.108 (2026-11-12)

- Fix: **csharp** a member call on a receiver typed by a lowercase, underscore-prefixed or keyword-like type (`_Pair`, `pair`, a field or primary-constructor parameter so typed) now binds, and a static call like `pair.Create()` resolves; namespace and unknown receivers still fail closed. Classic extension-method calls on `bool`/`char?` receivers also bind (#5174, thanks @JensD-git).
- Fix: **java** a call through a class-qualified static field (`Service.INSTANCE.get()`, and a chain `Service.INSTANCE.other().m()`) resolves via that field's declared type; a local or parameter that shadows the class name keeps that binding, and an instance field accessed as `Type.field` is not treated as static (#5149, thanks @MaxWang007).
- Fix: **sql** a routine body preserves comma joins (`FROM a, b`) so every table is read, and keeps a `@dblink` suffix as a distinct remote node instead of pointing the edge at a local same-named table (#5169, thanks @mohitdixit02).
- Fix: **sql** an unparsed derived table's alias (`FROM (SELECT ...) q` where the subquery fails to parse) is no longer mis-read as a table node; a real table after the subquery is unaffected (#5147, thanks @Yi-111-a).
- Fix: **path** `graphify path` prefers a route through real files over one that detours through a sourceless import hub (an external or stdlib module stub) when both are equally short and confident; when the only route is via a hub it is still returned (#5153, thanks @ayushcodes10).
- Fix: **report** GRAPH_REPORT.md keeps the extraction token cost from cost.json after a `graphify update`, instead of resetting it to zero on the AST-only rebuild path (#5154, thanks @kevin9327).
- Fix: **hooks** the search nudge softens when the graph may be stale (pending changes since the last build), mirroring the read nudge, instead of always telling the agent to query the graph; a genuinely unindexed file still gets the plain nudge (#5132, thanks @ayushcodes10).
- Fix: **serve** a graph reload no longer stalls every MCP request: the new graph is built off to the side and swapped in atomically, so concurrent requests keep being served the current graph instead of blocking for the whole rebuild, and a single in-flight reload is shared rather than rebuilt per waiter (#5177, thanks @ayushcodes10).
- Fix: **query** a `--context` filter naming a heritage relation (`inherits`, `implements`, `extends`) now reaches heritage edges that carry no context attribute, so the walk follows a class hierarchy instead of stopping at the seed; non-heritage context-less edges are still filtered out, and the header reports when a filter matched no edges (#5178, thanks @sunhouy).
- Fix: **sql** Oracle `[NON]EDITIONABLE` PROCEDURE/FUNCTION/TRIGGER DDL is recovered from the ERROR node instead of yielding only a file node; a table or routine literally named `editionable`, and non-routine DDL such as `EDITIONABLE VIEW`, are not mis-recovered (#5167, thanks @Yi-111-a).

The AST cache schema is bumped to 45; warm caches re-run the affected C#, Java and SQL extractions.

## 0.9.107 (2026-11-11)

- Fix: **cpp** a folded parameterless member declaration (`bar()`) records its implementation in `definition_file` as a path anchored to the same root as `source_file`, instead of a `../`-walk relative to the cache/out root. The zero-argument re