import {
	type DescriptionBlock,
	getDescriptionBlocks,
	selectDdcVariants,
} from "@/lib/compendium/descriptions";
import type { AnnotatedEntry, IconGlyph } from "@/lib/compendium/model";
import { splitDescriptionIconMarkers } from "@/lib/utils/iconGlyph";

// Glossary entries as plain text, for the Markdown views (`/build.md` and
// `/glossary.md`): every description the site has for an entry, with the
// page's rich text flattened into words.

// Clarity writes its own icon glyphs as characters from the Private Use Area,
// which are blank anywhere that does not ship its font.
const PRIVATE_USE_CHARACTERS = /[\uE000-\uF8FF]/g;

// Inline icons in a description are numbered markers into the entry's glyph
// list. In text, the icon's name stands in for it - unless the description
// already says that word right after, as in "[Special icon] Special ammo".
function replaceIconMarkers(text: string, iconGlyphs: IconGlyph[] | undefined) {
	const parts = splitDescriptionIconMarkers(text);
	let result = "";

	parts.forEach((part, partIndex) => {
		if (part.type === "text") {
			result += part.text;
			return;
		}

		const label = iconGlyphs?.[part.glyphIndex]?.label;
		if (!label) return;

		const next = parts[partIndex + 1];
		const nextText = next?.type === "text" ? next.text.trim() : "";
		if (nextText.toLowerCase().startsWith(label.toLowerCase())) return;

		result += label;
	});

	return result;
}

export function toPlainText(text: string, iconGlyphs: IconGlyph[] | undefined) {
	return replaceIconMarkers(text, iconGlyphs)
		.replace(PRIVATE_USE_CHARACTERS, "")
		.replace(/[ \t]{2,}/g, " ")
		.replace(/[ \t]+\n/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}

const SOURCE_LABELS: Record<string, string> = {
	bungie: "In-game text",
	clarity: "Clarity",
	ddc: "Data Compendium",
	manual: "Site note",
};

function describeSource(block: DescriptionBlock) {
	const label = SOURCE_LABELS[block.sourceId] ?? block.sourceId;
	return block.variantLabel ? `${label} (${block.variantLabel})` : label;
}

// "Label: text" for a one-line text, and the label over the text for a longer
// one, where a label in front of the first line would read as part of it.
function labelText(label: string, text: string) {
	return text.includes("\n") ? `${label}:\n${text}` : `${label}: ${text}`;
}

/**
 * One labelled text per source that describes the entry ("Clarity: ...",
 * "Data Compendium (Solar): ..."), then the entry's extra info. Pass an element
 * as `ddcVariant` to keep only that subclass's Data Compendium write-up.
 */
export function describeEntry(
	entry: AnnotatedEntry,
	ddcVariant?: string,
): string[] {
	const blocks = selectDdcVariants(getDescriptionBlocks(entry), ddcVariant);
	const lines: string[] = [];

	for (const block of blocks) {
		const text = toPlainText(block.text, block.iconGlyphs);
		if (text) lines.push(labelText(describeSource(block), text));
	}

	const extraInfo = entry.extraInfo
		? toPlainText(entry.extraInfo, undefined)
		: "";
	if (extraInfo) lines.push(labelText("Extra info", extraInfo));

	return lines;
}
