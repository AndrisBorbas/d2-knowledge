"use client";

import { Group, Panel, Separator } from "react-resizable-panels";

import type { CompendiumDataset } from "@/lib/compendium/model";

import { ClickedTooltipsDrawer } from "./ClickedTooltipsDrawer";
import { ClickedTooltipsPanel } from "./ClickedTooltipsPanel";
import { EntryListPanel } from "./EntryListPanel";
import { FilterHeader } from "./FilterHeader";
import { HoverPreviewCard } from "./HoverPreviewCard";
import { useClickedEntries } from "./useClickedEntries";
import { useCompendiumDataset } from "./useCompendiumDataset";
import { useEntryFiltering } from "./useEntryFiltering";
import { useHoverPreview } from "./useHoverPreview";

type CompendiumPreviewProps = {
	// Just enough entries to fill the first screen. The rest is fetched client
	// side so the prerendered payload stays small - see `useCompendiumDataset`.
	seed: CompendiumDataset;
};

export function CompendiumPreview({ seed }: CompendiumPreviewProps) {
	const { dataset, isComplete } = useCompendiumDataset(seed);

	const {
		searchInput,
		handleSearchChange,
		handleClearSearch,
		hasActiveQuery,
		effectiveQuery,
		activeGroups,
		toggleGroup,
		clearGroups,
		filterBarGroups,
		groupCategories,
		groupResultCounts,
		keywordMap,
		entryMap,
		visibleEntries,
	} = useEntryFiltering(dataset);

	const {
		hoverPreview,
		hoverCardRef,
		resolvedHoverTop,
		hoverCardStyle,
		hoveredEntry,
		handleKeywordHover,
		handleKeywordLeave,
	} = useHoverPreview({ keywordMap, entryMap });

	const {
		clickedEntries,
		isMobileDrawerOpen,
		setIsMobileDrawerOpen,
		handleKeywordClick,
		handleRemoveClickedEntry,
		handleClearClickedEntries,
	} = useClickedEntries({ keywordMap, entryMap });

	return (
		<div className="relative flex w-full flex-col text-sm">
			<FilterHeader
				searchInput={searchInput}
				onSearchChange={handleSearchChange}
				hasActiveQuery={hasActiveQuery}
				searchQuery={effectiveQuery}
				onClearSearch={() => void handleClearSearch()}
				filterBarGroups={filterBarGroups}
				activeGroups={activeGroups}
				onToggleGroup={toggleGroup}
				onClearGroups={clearGroups}
				groupCategories={groupCategories}
				groupResultCounts={groupResultCounts}
				resultCount={visibleEntries.length}
				clickedCount={clickedEntries.length}
				onOpenMobileDrawer={() => setIsMobileDrawerOpen(true)}
			/>

			<div className="mr-4 min-h-[60vh]">
				<div className="lg:hidden">
					<EntryListPanel
						entries={visibleEntries}
						entryMap={entryMap}
						keywordMap={keywordMap}
						hasActiveQuery={hasActiveQuery}
						isLoading={!isComplete}
						effectiveQuery={effectiveQuery}
						onClearSearch={() => void handleClearSearch()}
						onKeywordHover={handleKeywordHover}
						onKeywordLeave={handleKeywordLeave}
						onKeywordClick={handleKeywordClick}
						onGroupClick={toggleGroup}
						scrollMode="window"
					/>
				</div>

				<div className="hidden lg:flex">
					<Group
						orientation="horizontal"
						className="max-h-[calc(100vh-2rem)] min-h-[60vh]"
					>
						<Panel defaultSize="68%" minSize="20%">
							<div className="flex h-full flex-col">
								<div className="min-h-0 flex-1">
									<EntryListPanel
										entries={visibleEntries}
										entryMap={entryMap}
										keywordMap={keywordMap}
										hasActiveQuery={hasActiveQuery}
										isLoading={!isComplete}
										effectiveQuery={effectiveQuery}
										onClearSearch={() => void handleClearSearch()}
										onKeywordHover={handleKeywordHover}
										onKeywordLeave={handleKeywordLeave}
										onKeywordClick={handleKeywordClick}
										onGroupClick={toggleGroup}
									/>
								</div>
							</div>
						</Panel>
						<Separator className="group mx-2 flex w-2 items-center justify-center rounded-full bg-white/6 transition hover:bg-white/12">
							<div className="h-18 w-1 rounded-full bg-white/30 transition group-hover:bg-sky-200/80" />
						</Separator>
						<Panel defaultSize="32%" minSize="15%">
							<ClickedTooltipsPanel
								clickedEntries={clickedEntries}
								entryMap={entryMap}
								keywordMap={keywordMap}
								onKeywordHover={handleKeywordHover}
								onKeywordLeave={handleKeywordLeave}
								onKeywordClick={handleKeywordClick}
								onGroupClick={toggleGroup}
								onRemove={handleRemoveClickedEntry}
								onClearAll={handleClearClickedEntries}
							/>
						</Panel>
					</Group>
				</div>
			</div>

			<HoverPreviewCard
				hoveredEntry={hoveredEntry}
				hoverPreview={hoverPreview}
				hoverCardStyle={hoverCardStyle}
				resolvedHoverTop={resolvedHoverTop}
				hoverCardRef={hoverCardRef}
				entryMap={entryMap}
				keywordMap={keywordMap}
				onKeywordHover={handleKeywordHover}
				onKeywordLeave={handleKeywordLeave}
				onKeywordClick={handleKeywordClick}
				onGroupClick={toggleGroup}
			/>

			<ClickedTooltipsDrawer
				isOpen={isMobileDrawerOpen}
				onClose={() => setIsMobileDrawerOpen(false)}
				clickedEntries={clickedEntries}
				entryMap={entryMap}
				keywordMap={keywordMap}
				onKeywordHover={handleKeywordHover}
				onKeywordLeave={handleKeywordLeave}
				onKeywordClick={handleKeywordClick}
				onGroupClick={toggleGroup}
				onRemove={handleRemoveClickedEntry}
			/>
		</div>
	);
}
