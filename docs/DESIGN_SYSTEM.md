# Interaction and visual system

The application uses a warm neutral background, white surfaces, leafy brand artwork, a photographed dish illustration and hand-drawn shortcut icons. Green primary actions use white text. Gold communicates emphasis through artwork and focus treatment. Text and checkmarks carry meaning independently of color.

| Token | Value | Use |
| --- | --- | --- |
| Forest | #287557 | Main action, selected elements |
| Dark green | #205B43 | Secondary actions and text |
| Sage | #DCEDE2 family | Selected surfaces |
| Warm white | #F8F7F3 | Summaries |
| Amber | #E9B66D | Illustration accent |
| Ink | #202923 | Headings and body |
| Error | #B42318 | Recovery messages |

Inter Variable and Noto Sans Armenian are bundled locally. Body text uses the browser rem scale. Section headings use about 1.55rem, form controls 1rem, and secondary information about 0.9rem. The home headline is larger for recognition. Cards use 12–20px radii with a larger hero radius. Gap sizes range from 8 to 32px. Page width is capped at 1180px. Narrow views stack the choice cards and move persistent navigation to the bottom.

Controls live in apps/web/app/controls.tsx. Native labels, dialogs, date fields, progress, details and pressed states support keyboards and assistive technology. Group, management and research screens reuse the same spacing and components. Copy for home navigation and primary actions is keyed by locale in client.ts. Full translation remains outstanding.

Food imagery is illustrative. The built-in image generator produced the bowl cutout and a single sheet of 16 menu photographs. The sheet was divided into local WebP thumbnails. Prompts are recorded in IMAGE_PROMPTS.txt. No real venue or partnership is depicted.
