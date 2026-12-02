// Reexport your entry components here
export {default as Tree} from "./components/Tree.svelte"
export {default as TreeProvider} from "./components/TreeProvider.svelte"
export {default as ContextMenuItem} from "./components/ContextMenuItem.svelte"
export {default as ContextMenuDivider} from "./components/ContextMenuDivider.svelte"

// Core layer: the engine (for renderers) + the public controller every ctx carries
export { TreeEngine } from "./core/TreeEngine.svelte.js"
export type { TreeController } from "./core/tree-controller.js"
export { TREE_CONTROLLER_METHODS } from "./core/tree-controller.js"
export type { TreeEngineProps, PasteResult, NodeTransformContext, NodeTransformCallbackContext, NodeTransformCallback, BeforeCheckboxToggleContext, KeydownContext, BeforePasteContext, BeforeScrollContext, TreeScrollOptions, TreeScrollSource, BeforeCopyContext, BeforeCutContext, BeforeDeleteContext, NodeRef, NodeEventContext, NodeDragContext, DragStartContext, BeforeDropContext, DropGroup, NodeDropContext, ExternalDropData, ExternalDragOverContext, ExternalDropContext, NodeCopyContext, NodeCutContext, NodeDeleteContext, SelectionChangeContext, CheckedChangeContext, ExpandedChangeContext, BeforeExpandContext, TreeCallbackContext, FocusChangeContext, NodesChangeContext, ScrollToPathOptions, NodeIconRenderContext, TreeRenderIconCallback } from "./core/TreeEngine.svelte.js"
export { createTreeEngine } from "./core/createTreeEngine.js"

// Export types
export type { LTreeNode, NodeId, VisualState } from "./ltree/ltree-node.svelte.js"
export type { Ltree, LTreeConfig, DropPosition, DragDropMode, DropOperation, ToggleIconMode, IconSet, NodeTitleOverflow, TooltipPlacement, TooltipDelay, NodeRenderContext, ClickBehavior, CheckboxMode, CascadeCheckPolicy, FilterScope, IndexProgress, SearchStatus, SelectionMode, SelectMode, TreeMutationOptions, ExpandOptions, InsertPosition, NodeContext, SortContext, SortCompareContext, SortOptions, NodesSortContext, InsertArrayResult, InsertBranchResult, ReplaceBranchResult, RemoveBranchResult, RemoveBranchOptions, TreeChange, ProcessChangesResult } from "./ltree/types.js"

// Tooltip action (use:tooltip) — the hover/focus tooltip primitive the Tree uses
// internally; exported so consumers can reuse it on their own markup.
export { tooltip } from "./actions/tooltip.js"
export type { TooltipParams } from "./actions/tooltip.js"

// Clipboard types & utilities
export type { ClipboardEntry, TreeClipboard } from "./core/clipboard.js"
export { setClipboard, getClipboard, clearClipboard, hasClipboard, getClipboardOperation, uniqueName } from "./core/clipboard.js"
export type { TreeNavigation, TreeNavigationOverrides, NavigationPreset } from "./core/navigation.js"
export {
	NAVIGATION_ACTIONS,
	CLASSIC_KEY_BINDINGS,
	WAI_ARIA_KEY_BINDINGS,
	KEY_BINDING_PRESETS,
	isNavigationAction
} from "./core/key-bindings.js"
export type { NavigationAction, TreeKeyBindings } from "./core/key-bindings.js"
export type { RenderStats } from "./ltree/types.js"
export { DEFAULT_LABELS, LABELS_TAG, resolveLabel, createTreeLabels } from "./core/labels.js"
// Context-menu model (same as @keenmate/web-treeview; core /actions vendored)
export { createMenuDivider, isMenuDivider } from "./core/menu.js"
// Custom menu renderers: resolve a level's entries / a submenu the same way the built-in menu does
export { resolveMenuEntries, loadMenuChildren } from "./vendor/actions/resolve.js"
export type { ResolvedMenuEntry } from "./vendor/actions/resolve.js"
export type { TreeMenuContext, TreeMenuItem, TreeMenuEntry, TreeAction, TreeActionEventDetail, ActionItem, MenuItem, MenuEntry, MenuDivider, ActionEventDetail, ActionInvocation, ActionSource, ResolvedActionItem } from "./core/menu.js"
export type { TreeLabels, TreeLabelsInput } from "./core/labels.js"
// Page-wide locale (vendored core SPEC §12.24): window.components.locale.labels['svelte-treeview.<key>'] + translateCallback
export { getPageLocale, observePageLocale } from "./vendor/core/locale/page-locale.js"
export type { PageLocale, PageSecurity, LabelTranslateContext, TranslateCallback } from "./vendor/core/locale/page-locale.js"
export type { LoaderRenderContext, RenderLoaderCallback } from "./core/loader.js"
// Icons (vendored core SPEC §12.33): renderIcon + the reserved built-in names (masked from --base-icon-<name>)
export { renderIcon, BUILT_IN_ICON_NAMES } from "./vendor/core/dom/render-icon.js"
export type { IconRenderContext, RenderIconCallback, RenderIconOptions } from "./vendor/core/dom/render-icon.js"
export type { NodeCallbacks, NodeConfig, SelectionModifiers } from "./core/TreeEngine.svelte.js"

// Logging — a thin shim over the core logging module (vendored @keenmate/web-components-core,
// SPEC §12.1; namespace STV). Page-wide switch: window.components.logging.
export {
    enableLogging,
    disableLogging,
    resetLogging,
    setLogLevel,
    setCategoryLevel,
    LOGGING_CATEGORIES,
    initLogger,
    dataLogger,
    renderLogger,
    indexLogger,
    dragLogger,
    uiLogger
} from "./logger.js"
export type { Logger, LogLevelDesc } from "./logger.js"

// Theme context (vendored core SPEC §12.10) — the page / themeSource dark-light signal
// shared with every Keenmate component on the page. The page setting
// window.components.theme = 'dark'|'light'|'auto' (core 1.0.0; was setThemeMode())
// forces it for ALL of them (web-* components included); Tree's `themeSource` prop picks
// where one tree reads it from.
export { getThemeContext, observeThemeContext } from "./vendor/core/environment/theme.js"
export type { ColorScheme, ThemeMode, ThemeSource, ThemeListener } from "./vendor/core/environment/theme.js"

// Export performance logging utilities
export {
    enablePerfLogging,
    disablePerfLogging,
    setPerfThreshold,
    isPerfLoggingEnabled,
    perfStart,
    perfEnd,
    perfMeasure,
    perfSummary
} from "./perf-logger.js"

// Responsive / device / container-size signal (transferred 1:1 from
// @keenmate/web-components-core; see src/lib/vendor/core/environment/README.md). The
// tree renders inline and does not change its own behaviour on these — they're
// exposed so a consumer can adapt settings to the space (AB10-style). The
// runes-friendly `containerSize`/`environmentState` bridges are for use inside a
// Svelte component; the raw observers are for app-level (non-Svelte) code.
export { containerSize, environmentState } from "./core/responsive.svelte.js"
export type { ReactiveSize, ReactiveEnvironment } from "./core/responsive.svelte.js"
export {
    observeEnvironment,
    observeViewport,
    getEnvironment,
    classifyDevice,
    TABLET_MIN_SHORT_SIDE
} from "./vendor/core/environment/environment.js"
export type {
    EnvironmentSnapshot,
    EnvironmentListener,
    ObserveEnvironmentOptions,
    PointerAccuracy,
    Orientation,
    OS,
    BreakpointMap,
    DeviceClass
} from "./vendor/core/environment/environment.js"
export { observeElementSize } from "./vendor/core/environment/element-size.js"
export type { ElementSize, ElementSizeListener, ObserveElementSizeOptions } from "./vendor/core/environment/element-size.js"
export { MOTION_VALUES, getPageMotion, observePageMotion } from "./vendor/core/environment/motion.js"
export type { Motion } from "./vendor/core/environment/motion.js"

// Export global API type and ensure registration runs
export type { GlobalTreeviewAPI } from "./global-api.js"
import "./global-api.js"
