# Rachel Roday's website

A Quarto website with R. The files in this folder are the originals: edit them on your computer, then upload the changes to GitHub, which rebuilds the site by itself.

## Put it online the first time

Everything here works in a web browser, with nothing to install.

1. On GitHub, create a new **public** repository named `YOUR-USERNAME.github.io` (your own username). Leave it empty, with no README.
2. In the new repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Go back to the repository's front page and click **uploading an existing file**.
4. Open this folder on your computer, select everything inside it (not the folder itself), and drag it into the browser window. Check that `.github` is in the list.
5. Click **Commit changes**.
6. Open the **Actions** tab. When the run has a green check, after a few minutes, the site is at `https://YOUR-USERNAME.github.io`.

If you skipped step 2, the run fails. Fix the setting, then open the failed run and click **Re-run all jobs**.

## Preview on your computer

1. Open `rachel-roday-website.Rproj` in RStudio.
2. Once only, run `install.packages(c("knitr", "rmarkdown"))` in the Console.
3. In the **Terminal** tab, run `quarto preview`. The site opens and updates as you save. (RStudio includes Quarto.)

Tables are read when a page builds, so after changing a CSV, save the page that uses it to refresh the preview.

## Update the live site

- **In the browser:** open the same folder on GitHub, choose **Add file > Upload files**, drop in the changed files, and commit. Upload each file into the folder it came from.
- **With Git in RStudio:** use the Git tab to commit and push.

Don't upload the `_site` folder. That's the built preview.

## What to edit

| To change | Edit |
|---|---|
| Papers | `data/publications.csv` |
| Talks | `data/talks.csv` |
| Portfolio pieces, press, videos | `data/scicomm.csv` |
| Species names, dates, summaries | `data/species.csv` |
| Text on a species page | `research/shad.qmd` and the others in that folder |
| Home page | `index.qmd` |
| About, CV | `about.qmd`, `cv.qmd` |
| Colors | the named list at the top of `styles.scss` |
| Menu, footer | `_quarto.yml` |

The CSVs open in Excel; save them as **CSV UTF-8**. Commas or semicolons both work. In any cell, `*text*` makes italics and `**text**` makes bold.

The first matching row shows first, so add new papers and talks at the top.

## Add photos

Drop photos into a folder in `images/photos/` and they appear on that page. The file name becomes the caption: `Seining-on-the-Brandywine.jpg` shows as "Seining on the Brandywine". Shrink photos to about 1600 pixels wide first.

For a longer caption or an AUP number, add a row to `data/photos.csv`. Photos that aren’t on the site yet are in `photo-archive/`.

For a picture on a portfolio tile, put it in `images/photos/scicomm/` and type its file name in the `image` column of `data/scicomm.csv`.

Photos in `images/photos/teaching/` show under "Teaching and coding" on the portfolio page.

## Add a species

1. Add a row to `data/species.csv`. `zone` sets the color: `sky`, `surface`, `mid`, `blue`, `dim`, or `deep`.
2. Add a drawing named after the `id`, such as `images/species/puffin.svg`. There is already an unused `sturgeon.svg`.
3. Copy a page in `research/`, name it after the `id`, and change the name inside `banner("...")`.
4. Add the page to the Research menu in `_quarto.yml`, and its `id` to the list next to `@each $id in` in `styles.scss`.
5. To put it in the home page scene, copy a `dweller(...)` line in `index.qmd`.

## Fonts

Young Serif and Figtree, both under the SIL Open Font License, are stored in `fonts/`, so the site loads nothing from Google.

## Movie tracker (separate from the main site)

The `movies` folder is its own small site at https://rroday.github.io/movies/. Nothing on the main site links to it.
To add or change movies for good, edit `movies/movies.js`: one movie per line, in the format explained at the top of that file.
The "Add a movie" box looks films up on Wikidata; movies added that way are saved in the browser.
Checkmarks and notes are saved in the browser, not in this repository.

## Elora's character sheet (separate from the main site)

The `elora` folder is its own small site at https://rroday.github.io/elora/. Nothing on the main site links to it.
Change her stats, notes, and items on the page itself. `elora/rules.js` holds the starting sheet and the monk rules by level, and `elora/portrait.js` draws and animates her.
Without a sync key, changes stay in the browser. With one, they save to a secret gist (`elora-adna.json`) on Rachel's GitHub, not in this repository.
After changing a file in `elora`, raise its `?v=` number in `index.html` and `sw.js`, and the `elora-v` number in `sw.js`.
