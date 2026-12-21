# Helper functions that turn the tables in data/ into web page pieces.
# You normally don't need to edit this file: edit the CSVs and .qmd pages.

library(knitr)

# Finds the project folder, so pages in research/ can use the same paths
root <- function(...) {
  d <- normalizePath(getwd(), "/")
  while (!file.exists(file.path(d, "_quarto.yml"))) {
    if (dirname(d) == d) stop("Can't find _quarto.yml. Open the .Rproj file first.")
    d <- dirname(d)
  }
  file.path(d, ...)
}

# Link prefix: "" for pages in the main folder, "../" for pages in research/
up <- function() if (file.exists("_quarto.yml")) "" else "../"

# Reads a table whether Excel saved it with semicolons or commas,
# and as UTF-8 or the older Windows encoding
read_table <- function(name) {
  x <- readLines(root("data", paste0(name, ".csv")), warn = FALSE, encoding = "bytes")
  x <- sub("^\xef\xbb\xbf", "", x, useBytes = TRUE)
  ok <- validUTF8(x)
  x[!ok] <- iconv(x[!ok], "windows-1252", "UTF-8")
  Encoding(x) <- "UTF-8"
  n <- function(ch) lengths(regmatches(x[1], gregexpr(ch, x[1], fixed = TRUE)))
  d <- read.csv(text = x, sep = if (n(";") >= n(",")) ";" else ",", quote = "\"",
                colClasses = "character", na.strings = NULL, encoding = "UTF-8",
                check.names = FALSE, strip.white = TRUE)
  d[d[[1]] != "", , drop = FALSE]     # skip blank rows
}

show_html <- function(...) asis_output(paste0("\n```{=html}\n", paste(unlist(list(...)), collapse = ""), "\n```\n"))

# *italics* and **bold** work inside the CSVs
fmt <- function(x) {
  x <- gsub("&", "&amp;", x, fixed = TRUE)
  x <- gsub("\\*\\*(.+?)\\*\\*", "<strong>\\1</strong>", x, perl = TRUE)
  gsub("\\*(.+?)\\*", "<em>\\1</em>", x, perl = TRUE)
}
link <- function(text, url) ifelse(url == "", text, paste0('<a href="', gsub("&", "&amp;", url, fixed = TRUE), '">', text, "</a>"))

# One animal drawing from images/species/
critter <- function(id, decorative = TRUE) {
  s <- paste(readLines(root("images/species", paste0(id, ".svg")), warn = FALSE), collapse = "")
  if (decorative) s <- sub('role="img" aria-label="[^"]*"', 'aria-hidden="true"', s)
  s
}

species <- function() read_table("species")
one_species <- function(id) { s <- species(); s[s$id == id, ] }

# The colored header at the top of each species page
banner <- function(id) {
  s <- one_species(id)
  show_html('<header class="banner zone-', s$zone, '"><div class="wrap"><div><h1>', fmt(s$name),
            "</h1><p>", fmt(s$summary), '</p></div><div class="animal">', critter(id, FALSE), "</div></div></header>",
            '<div class="wrap"><dl class="facts">',
            "<div><dt>Species</dt><dd>", fmt(s$latin), "</dd></div>",
            "<div><dt>Where</dt><dd>", fmt(s$where), "</dd></div>",
            "<div><dt>When</dt><dd>", fmt(s$years), "</dd></div>",
            "<div><dt>Methods</dt><dd>", fmt(s$methods), "</dd></div></dl></div>")
}

# Plain header for the other pages
page_header <- function(title, text = "")
  show_html('<header class="banner plain"><div class="wrap"><div><h1>', fmt(title), "</h1>",
            if (text != "") paste0("<p>", fmt(text), "</p>"), "</div></div></header>")

species_buttons <- function() {
  s <- species()
  show_html('<div class="species-key" role="group" aria-label="Show research by species">',
            '<button type="button" data-species="all" aria-pressed="true">All species</button>',
            sprintf('<button type="button" data-species="%s" aria-pressed="false">%s%s</button>',
                    s$id, vapply(s$id, critter, ""), fmt(s$name)), "</div>")
}

species_layers <- function() {
  s <- species()
  show_html('<div class="layers">',
            sprintf('<a class="layer" data-species="%s" href="%s.html"><div class="swatch zone-%s">%s</div><div class="about"><h2>%s</h2><div class="quiet">%s</div><p>%s</p></div></a>',
                    s$id, s$id, s$zone, vapply(s$id, critter, ""), fmt(s$name), fmt(s$years), fmt(s$summary)),
            "</div>")
}

# Lists from publications.csv or talks.csv. Give `id` to show one species group.
row_list <- function(d) {
  if (!nrow(d)) return(invisible())
  icon <- ifelse(d$species == "", "",
                 sprintf('<a href="%s%s" aria-label="More about %s">%s</a>', up(),
                         ifelse(d$species == "coding", "scicomm.html#teaching-and-coding", paste0("research/", d$species, ".html")), d$species,
                         vapply(d$species, function(i) if (i == "") "" else critter(i), "")))
  show_html('<ul class="rows">',
            paste0('<li><div class="icon">', icon, '</div><div><span class="t">', link(fmt(d$title), d$link),
                   '</span><span class="m">', d$meta, "</span></div></li>"), "</ul>")
}

publications <- function(id = NULL, status = NULL, n = Inf) {
  d <- read_table("publications")
  if (!is.null(id)) d <- d[d$species == id, ]
  if (!is.null(status)) d <- d[d$status %in% status, ]
  d$meta <- paste0(fmt(d$authors), "<br>", ifelse(d$journal == "", "", paste0("<em>", fmt(d$journal), "</em>")),
                   ifelse(d$details == "", "", paste0(ifelse(d$journal == "", "", ", "), fmt(d$details))),
                   ifelse(d$status == "Published", paste0(" (", d$year, ")"),
                          paste0(ifelse(d$journal == "" & d$details == "", "", ". "), d$status)))
  row_list(head(d, n))
}

talks <- function(id = NULL, n = Inf) {
  d <- read_table("talks")
  if (!is.null(id)) d <- d[d$species == id, ]
  d$meta <- paste0(fmt(d$event), "<br>", fmt(d$place), ", ", d$date)
  row_list(head(d, n))
}

# Portfolio tiles and press lists from scicomm.csv
pieces <- function(section) {
  d <- read_table("scicomm"); d <- d[d$section == section, ]
  cover <- vapply(seq_len(nrow(d)), function(i) {
    if (d$image[i] != "") return(sprintf('<img src="%simages/photos/scicomm/%s" alt="">', up(), d$image[i]))
    paste(vapply(strsplit(d$drawings[i], " +")[[1]], critter, ""), collapse = "")
  }, "")
  show_html('<div class="pieces">',
            sprintf('<article class="piece"><div class="cover zone-%s">%s</div><h3>%s</h3><p class="quiet">%s, %s</p><p>%s</p></article>',
                    d$zone, cover, link(fmt(d$title), d$link), fmt(d$outlet), d$date, fmt(d$description)), "</div>")
}

press <- function(section = "press") {
  d <- read_table("scicomm"); d <- d[d$section == section, ]
  show_html('<ul class="rows years">',
            sprintf('<li><div class="y">%s</div><div><span class="t">%s</span><span class="m">%s%s</span></div></li>',
                    d$date, link(fmt(d$title), d$link), fmt(d$outlet),
                    ifelse(d$description == "", "", paste0(". ", fmt(d$description)))), "</ul>")
}

# Shows every photo in images/photos/<folder>/. The file name becomes the caption:
# "Seining-on-the-Brandywine.jpg" is shown as "Seining on the Brandywine"
photos <- function(folder, skip = NULL) {
  f <- list.files(root("images/photos", folder), pattern = "\\.(jpe?g|png|webp|gif)$", ignore.case = TRUE)
  f <- setdiff(f, skip)
  if (!length(f)) return(invisible())
  cap <- gsub("[-_]+", " ", tools::file_path_sans_ext(f))
  # Captions and AUP numbers from data/photos.csv replace the file name
  info <- read_table("photos"); i <- match(f, info$file)
  cap <- ifelse(is.na(i) | info$caption[i] == "", cap, fmt(info$caption[i]))
  aup <- ifelse(is.na(i), "", info$aup[i])
  alt <- gsub("<[^>]+>", "", cap)
  cap <- paste0(cap, ifelse(aup == "", "", paste0(". Fish handled under AUP ", aup)))
  show_html('<div class="photo-strip">',
            sprintf('<figure><img src="%simages/photos/%s/%s" alt="%s" loading="lazy"><figcaption>%s</figcaption></figure>',
                    up(), folder, vapply(f, URLencode, ""), alt, cap), "</div>")
}

# The first photo in a folder, shown large with no caption
portrait <- function(folder, alt) {
  f <- list.files(root("images/photos", folder), pattern = "\\.(jpe?g|png|webp)$", ignore.case = TRUE)
  if (!length(f)) return(invisible())
  show_html('<img class="portrait" src="', up(), "images/photos/", folder, "/", URLencode(f[1]), '" alt="', alt, '">')
}
