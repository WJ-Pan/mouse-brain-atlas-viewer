# Fieldnote — Mouse fMRI atlas viewer

A local browser app for viewing registered 3D mouse fMRI findings in the Scalable Brain Atlas ABA_v3 coordinate grid. The default atlas is `P56_Atlas_downsample2.nii.gz`; `P56_Annotation_downsample2.nii.gz` supplies label indices, and the ABA_v3 label mapper supplies the matching acronyms and full names. All files are read locally in the browser.

## Open the app

Open `index.html` in a modern browser. The three default files are embedded in `assets/defaults.js`, and the 3D mesh worker is bundled in the page so the viewer also works from a `file://` URL. If your browser blocks local scripts, run `./serve.ps1` from PowerShell in this folder and open `http://localhost:8000`.

## Use

1. The ABA_v3 P56 atlas image, annotation volume, and label names load at startup.
2. Choose a 3D statistical or effect map in NIfTI or single-file NRRD format.
3. Hover or click a slice to inspect the anatomy. Clicking pins a crosshair and synchronizes the other slices; the last location is saved in browser storage.
4. Custom annotations should be accompanied by their matching label mapper. JSON uploads accept the ABA label-mapper array format or an Allen structure-graph JSON.

The findings map is sampled into the atlas grid using each volume's spatial transform. The viewer does not perform image registration. NIfTI pairs (`.hdr` + `.img`), detached NRRD payloads, 4D time series, and non-raw/non-gzip NRRD encodings are not supported. Reduce a time series to a 3D statistic/effect map before loading.

The default files and label mapper are from [Scalable Brain Atlas — ABA_v3](https://scalablebrainatlas.incf.org/mouse/ABA_v3).
