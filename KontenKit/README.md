# KontenKit 1.7 for EffectCraft

English ScriptUI panel for product spots, kinetic typography and 2D explainers. Tested headlessly on EffectCraft 0.27.0 for Windows. No third-party effects needed.

**Continuing development?** Read [PRD.md](../PRD.md) first (Indonesian). It records product decisions, the no-music requirement, release gates, and the next task. The current WAV pack has not passed the proposed Natural Only listening review.

## Try it in a new composition

For the square interface study, open **Type → Build Sleep UI / 1:1** after loading the panel. The end title also sets the sender name. This 334-frame study uses editable Segoe UI text and shape layers, not the reference movie. Inspect `Morph / control` for the animated shape size, roundness, color and rotation. Segoe UI and Segoe UI Semibold are recommended; other fonts can change the spacing. Select **Silent** to skip SFX.

## Library and Auto SFX

### Editable vector gallery

Open a composition, run the current `KontenKit.jsx`, and open **Vectors**. Choose **ZAID PRD** or **Education**, or search by English name or Indonesian keyword (try `tanaman`, `kapal`, or `kursor`). Use Back and Next to browse four assets at a time. Set Size as a percentage of the shorter composition dimension, Length in frames and an optional Caption. Click the asset name to insert at the playhead. Expand **Contents** on the selected shape for paths, fills, strokes and transforms. A caption is a separate parented text layer.

The 16 designs are embedded in the JSX. For previews, keep `KontenKit-Vectors` beside the JSX or use **Choose Thumbnail Folder...** to grant access to that folder for the session. The name buttons work even when previews are unavailable. [See the rendered gallery](KontenKit-Vectors/Gallery.png) or open [the editable EC gallery](KontenKit-Vectors/Gallery.ecproj).

To customize artwork, edit a source SVG in VectorCraft, export a plain SVG and choose **Insert SVG File...**. This inserts a new copy. Embedded buttons keep their original artwork. Use simple paths and shapes with a viewBox or pixel dimensions. Add editable text via Caption. Advanced masks, gradients, filters and nested styling may translate differently. The importer rejects text, embedded images, use references, and elements EC reports as skipped. Each insert uses EffectCraft's `edit.pasteSvg` command.

- **Library → Insert at Playhead** creates a chat bubble, button, answer chip, clock (whole hours 1–12), stats card or moon badge. Move the selected parent shape; edit its text separately. The caption is fitted at insertion. These are built-in vector components, not a browser for importing arbitrary files.
- **Build Clock Quiz / 9:16** adds a new 10-second Indonesian quiz with a pause for guessing and a timed answer. Use **Silent** if the sound pack is not configured.
- **SFX → Auto SFX** works on the composition or selected layers. It recognizes KontenKit component names, the Sleep UI timeline, text reveals and some large transform moves. It is rule-based, not audio analysis. It skips candidates within 0.32 seconds of existing `SFX ` audio layer starts. Keep generated layer names for best results. The new WAV layers are independent; move them manually after retiming a scene or undo and run again.

## Install and try the water demo

1. Keep `KontenKit.jsx` and `KontenKit-SFX/` together. Use **File → Scripts → Run Script File…** on the JSX for a floating panel, or **Install ScriptUI Panel…** for a dockable copy under **Window**. If upgrading, close the previous panel and reopen the installed version.
2. Installation copies the panel, not its sibling WAV folder. In **SFX → Choose SFX Folder…**, select the original `KontenKit-SFX` directory. Keep the WAV files available to projects using them. The panel remembers this location.
3. Choose **Type → Build Water Demo**. The demo adds a new 12-second, 1080×1920 composition at 30 fps, without changing the existing composition. Choose **Silent** to skip audio entirely. Press Space in the new composition to preview. Building the demo does not export a movie.

The demo combines editable native text, a gradient, a glass card, water effects, orbiting shapes, a vector bottle, a macro pass and a final price card. The product and price are fictional. All visual assets are generated inside EC; only the optional one-shot sounds use external media.

## Type, Studio and SFX

- **Type**: select unlocked text layers, set duration and layer gap in frames, then **Animate In** or **Animate Out** at the playhead. Soft Focus and Letter Drift combine blur and movement; Word Lift and Line Rise group by words and lines. Tracking Reveal animates character spacing. Change the copy normally or edit `KK ... → Range Selector → Offset` to retime. Existing text animators remain, so check for overlapping cues.
- **Studio**: set a length in frames, then add an Ocean, Sunset or Pearl animated background. **Liquid Glass** simulates a lens with a masked adjustment layer, magnification, optional blur, translucent rims and a moving highlight. Keep visible artwork below it, place text above it and move **Glass Frame**, not its child lens. This is a stylized composite, not a physical fluid simulation.
- **Water**: Ripples and Bubbles affect underlying imagery. Splash creates a separate Liquid Particles layer with an animated birth rate. Set initial intensity from 1–200%, then refine in **Effect Controls**. Lower preview resolution if playback is slow.
- **Orbit**: arrange selected unparented 2D layers in a circle centered in the composition and animate one turn. This replaces static placement; it refuses animated Position. **Iris Wipe** covers a cut halfway through the chosen length.
- **SFX**: insert Tap, Pop, Sweep, Glass or Land at the playhead or at selected layers’ **in-points** (not their first keyframes). Coincident starts share one cue. Adjust gain in the panel or on the audio layers. The included 48 kHz mono WAVs are generated by `python make_sfx.py` using the Python standard library; regeneration isn't needed to run the panel.
- **Product**: Toss + Land, Detail Sweep and Lift Off keyframe Position, Scale and Rotation on one unparented layer. Set the pose first and use a fresh layer for each shot.

## Motion for product ads and 2D animation

1. In a composition, stack the layers in the order you want them to appear, top to bottom. For example: product, price, CTA.
2. Select the layers and place the playhead at the start of the reveal. In **Motion**, enter the move length and gap in frames, then choose **Slide + Fade** or **Pop In**. The animation ends at each layer's original position or scale and opacity.
3. For a camera-style push-in, move the playhead later and select only the artwork that should move. Put the main subject at the top of that selection. Use **Focus Zoom** to push toward its anchor point, hold, and return. Leave the CTA or other fixed overlays unselected.

The panel writes editable timeline keyframes. Reveals refuse existing keys, active expressions, or separated dimensions on properties they would edit. If a layer was already visible, the reveal keeps its earlier appearance and hides it at the playhead before bringing it back. For a true first entrance, start the layer at the reveal or stagger start. Focus Zoom uses a new null and requires unparented 2D layers with no child layers; it does not track moving subjects during the hold. To revise an applied move, edit its keyframes or undo and reapply.

## Headless smoke test (Windows)

From this folder in PowerShell:

```powershell
$folder = [IO.Path]::Combine([IO.Path]::GetTempPath(), [guid]::NewGuid().ToString())
New-Item -Type Directory -Path $folder -ErrorAction Stop | Out-Null
try {
    Copy-Item KontenKit-SFX $folder -Recurse
    $fixture = Join-Path $folder "suite.jsx"
    Set-Content -LiteralPath $fixture -Encoding ASCII -Value @(
        (Get-Content -Raw KontenKit.jsx)
        (Get-Content -Raw tests/MotionSmoke.jsx)
        (Get-Content -Raw tests/StudioSmoke.jsx)
        (Get-Content -Raw tests/VectorSmoke.jsx)
    )
    & 'C:\Program Files\EffectCraft\effectcraft-cli.exe' script $fixture --empty
    if ($LASTEXITCODE -ne 0) { throw "EffectCraft smoke test failed." }
} finally {
    if ($folder -and (Test-Path -LiteralPath $folder)) { Remove-Item -LiteralPath $folder -Recurse }
}
```

The test uses new temporary compositions without opening or saving a user project. Panel docking and mouse interaction still need a desktop check.
