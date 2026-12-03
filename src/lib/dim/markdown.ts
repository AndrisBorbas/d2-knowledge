import type { AnnotatedEntry } from "@/lib/compendium/model";
import { describeEntry } from "@/lib/compendium/plain-text";

import type { EntryCatalog } from "./catalog";
import {
	collectBuildEntryIds,
	collectReferencedEffects,
	type ResolvedBuild,
	type ResolvedItem,
	type ResolvedPlug,
} from "./resolve";

// A build as plain Markdown: every name with every description the site has
// for it, for a reader that wants the whole build as text rather than as a page
// of icons - which mostly means an AI asked to summarize it.

// Indents a multi-line description so it stays inside its list item.
function indent(text: string, spaces: number) {
	const padding = " ".repeat(spaces);
	return text
		.split("\n")
		.map((line) => (line ? `${padding}${line}` : line))
		.join("\n");
}

// "- **Name** x2 (group, group)" and the description under it.
function renderEntryItem(
	title: string,
	entry: AnnotatedEntry | undefined,
	options: { count?: number; ddcVariant?: string },
) {
	const count =
		options.count !== undefined && options.count > 1
			? ` x${String(options.count)}`
			: "";
	const tags = entry?.groups.length ? ` (${entry.groups.join(", ")})` : "";
	const lines = [`- **${title}**${count}${tags}`];

	if (!entry) return lines.join("\n");

	for (const line of describeEntry(entry, options.ddcVariant)) {
		lines.push(indent(line, 2));
	}
	return lines.join("\n");
}

function renderPlugList(
	plugs: ResolvedPlug[],
	getEntry: (entryId: string) => AnnotatedEntry | undefined,
	ddcVariant?: string,
) {
	return plugs
		.map((plug) =>
			renderEntryItem(plug.name, getEntry(plug.entryId), {
				count: plug.count,
				ddcVariant,
			}),
		)
		.join("\n");
}

function renderItem(
	item: ResolvedItem,
	getEntry: (entryId: string) => AnnotatedEntry | undefined,
) {
	const details = [
		item.tierLabel,
		item.isEquipped ? "equipped" : "in inventory",
	].filter(Boolean);
	const name = item.name ?? `Unknown item (hash ${String(item.hash)})`;
	const parts = [`### ${name} (${details.join(", ")})`];

	const itemEntries = item.entryIds.map((entryId) => {
		const entry = getEntry(entryId);
		return renderEntryItem(entry?.title ?? entryId, entry, {});
	});
	const plugEntries = renderPlugList(item.plugs, getEntry);

	if (itemEntries.length > 0 || plugEntries) {
		parts.push([...itemEntries, plugEntries].filter(Boolean).join("\n"));
	} else {
		parts.push("This link does not include perks for this item.");
	}

	return parts.join("\n\n");
}

export function renderBuildMarkdown(
	build: ResolvedBuild,
	catalog: EntryCatalog,
): string {
	const manifestEntryById = new Map(
		build.manifestEntries.map((entry) => [entry.id, entry]),
	);
	const getEntry = (entryId: string) =>
		catalog.entryById.get(entryId) ?? manifestEntryById.get(entryId);

	const sections: string[] = [];

	const subtitle = [build.className, build.subclass?.name]
		.filter(Boolean)
		.join(" | ");
	sections.push(
		[`# ${build.name}`, subtitle, build.notes ? `Notes: ${build.notes}` : ""]
			.filter(Boolean)
			.join("\n\n"),
	);

	if (build.subclass) {
		const subclassParts = [
			`## Subclass: ${build.subclass.element} ${build.subclass.className}`,
		];
		for (const slot of build.subclass.slots) {
			subclassParts.push(
				`### ${slot.label}`,
				renderPlugList(slot.plugs, getEntry, build.subclass.element),
			);
		}
		sections.push(subclassParts.join("\n\n"));
	}

	if (build.weapons.length > 0) {
		sections.push(
			[
				"## Weapons",
				...build.weapons.map((item) => renderItem(item, getEntry)),
			].join("\n\n"),
		);
	}
	if (build.armor.length > 0) {
		sections.push(
			[
				"## Armor",
				...build.armor.map((item) => renderItem(item, getEntry)),
			].join("\n\n"),
		);
	}
	if (build.otherItems.length > 0) {
		sections.push(
			[
				"## Other items",
				...build.otherItems.map((item) => renderItem(item, getEntry)),
			].join("\n\n"),
		);
	}

	if (build.armorMods.length > 0) {
		sections.push(
			`## Armor mods\n\n${renderPlugList(build.armorMods, getEntry)}`,
		);
	}
	if (build.armorPerks.length > 0) {
		sections.push(
			`## Armor perks\n\n${renderPlugList(build.armorPerks, getEntry)}`,
		);
	}

	if (build.setBonuses.length > 0) {
		const setParts = ["## Armor set bonuses"];
		for (const bonus of build.setBonuses) {
			setParts.push(
				`### ${bonus.setName} (${String(bonus.pieceCount)} pieces)`,
				renderPlugList(bonus.plugs, getEntry),
			);
		}
		sections.push(setParts.join("\n\n"));
	}

	if (build.artifactPerks.length > 0) {
		sections.push(
			`## Artifact perks\n\n${renderPlugList(build.artifactPerks, getEntry)}`,
		);
	}

	const referencedEffects = collectReferencedEffects(
		collectBuildEntryIds(build),
		catalog,
		build.className,
	);
	if (referencedEffects.length > 0) {
		const effectItems = referencedEffects.map((effect) => {
			const entry = getEntry(effect.entryId);
			return renderEntryItem(entry?.title ?? effect.entryId, entry, {});
		});
		sections.push(
			[
				"## Referenced effects",
				"Effects that the descriptions above mention, most mentioned first.",
				effectItems.join("\n"),
			].join("\n\n"),
		);
	}

	if (build.unrecognizedHashes.length > 0) {
		sections.push(
			`## Not recognized\n\n${String(build.unrecognizedHashes.length)} item hashes are not in the site's data (usually shaders, ornaments, stat mods or newer gear): ${build.unrecognizedHashes.join(", ")}`,
		);
	}

	return `${sections.join("\n\n")}\n`;
}
