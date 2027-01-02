// ============================================================================
// DarkFrameAnalyzer.js — Dark frame series analysis for PixInsight
// ============================================================================
//
// Analyzes a series of dark FITS frames, computes key statistics for each
// frame and identifies outliers to exclude before WBPP integration.
//
// Copyright (C) 2026-2027 CaeloWorks
//
// This program is free software: you can redistribute it and/or modify it
// under the terms of the GNU General Public License as published by the
// Free Software Foundation, either version 3 of the License, or (at your
// option) any later version. See <https://www.gnu.org/licenses/gpl-3.0>.
// ============================================================================

#engine v8

#feature-id    DarkFrameAnalyzer : CaeloWorks > DarkFrameAnalyzer
#feature-info  Astrophotography dark series analysis for outlier detection \
               before WBPP integration. Computes median, MAD, hot pixels and \
               spatial uniformity, and flags out-of-spec frames.
#feature-icon  @script_icons_dir/DarkFrameAnalyzer.svg

CoreApplication.ensureMinimumVersion(1, 9, 4);

#define VERSION "1.12.0"
#define TITLE   "Dark Frame Analyzer"
#define SCALE   65535


// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

var DEFAULT_PARAMS = {
   outlierSigmaMedian:    3.0,
   outlierSigmaMad:       3.0,
   outlierSigmaHotpx:     3.0,
   outlierSigmaUniformity: 3.0,
   tempDeviationMax:      0.5,
   hotPixelThresholdADU:  5000,
   saturatedPixelsMax:    1000,
   medianAbsDeviationWarn: 80.0,
   medianAbsDeviationCrit: 128.0,
   madAbsDeviationWarn:   20.0,
   uniformityDeltaMax:    100.0,
   patchSize:             200
};

// TreeBox column layout
var COL_DELTA = 7;   // corner-vs-center gradient (ADU)
var COL_STATE = 8;   // severity / status
var COL_PATH  = 9;   // hidden: full file path (unique row identifier)
var NUM_COLS  = 10;
var COL_SPACER = 10; // trailing empty column used as flexible space: it is the
                     // stretch target and sits under the vertical scrollbar, so
                     // the real columns keep their widths and none is masked


// ============================================================================
// LOCALIZATION
// ============================================================================
//
// All user-visible strings live in the STRINGS table below. English is the
// reference language and the fallback when a key is missing in another
// language. The selected language persists across sessions via Settings.
//
// tr("key", a, b, ...) returns the string for the current language with
// %1, %2, ... placeholders replaced by the extra arguments.

var SETTINGS_KEY_BASE = "DarkFrameAnalyzer";

var STRINGS = {

   en: {
      // Main dialog
      "help":              "Add dark frames (FITS or XISF), configure the detection thresholds, then run the analysis.",
      "lang.label":        "Language:",
      "col.num":           "#",
      "col.file":          "File",
      "col.temp":          "Temp.",
      "col.median":        "Median",
      "col.noise":         "Noise",
      "col.hotpx":         "Hot px",
      "col.sat":           "Sat.",
      "col.unif":          "Δ corn.",
      "col.state":         "Status",
      "files.group":       "Darks",
      "btn.addFiles":      "Darks",
      "btn.addFiles.tt":   "Add FITS files",
      "btn.addDir":        "Directory",
      "btn.addDir.tt":     "Add all FITS files from a directory",
      "btn.remove":        "Remove",
      "btn.remove.tt":     "Remove the selected files",
      "btn.clear":         "Clear all",
      "btn.clear.tt":      "Remove all files",
      "dlg.selectFiles":   "Select dark frames",
      "dlg.darkFilter":    "Dark frames (FITS, XISF)",
      "dlg.fitsFilter":    "FITS files",
      "dlg.xisfFilter":    "XISF files",
      "dlg.selectDir":     "Select a directory of darks",
      "params.group":      "Detection thresholds",
      "temp.group":        "Temperature",
      "temp.hint":         "Tolerated difference between setpoint and sensor temperature.",
      "temp.max":          "Max deviation (°C):",
      "median.group":      "Median",
      "median.hint":       "Detects darks whose thermal signal differs from the series.",
      "lbl.sigma":         "Sensitivity (sigma):",
      "lbl.warnAdu":       "Warning (ADU):",
      "lbl.critAdu":       "Rejection (ADU):",
      "noise.group":       "Noise",
      "noise.hint":        "Detects abnormal read noise (image MAD).",
      "hotpx.group":       "Hot pixels",
      "hotpx.hint":        "Counts pixels above the threshold and detects deviations.",
      "hotpx.threshold":   "Threshold (ADU):",
      "sat.group":         "Saturation",
      "sat.hint":          "Maximum number of saturated pixels accepted per dark.",
      "sat.max":           "Max saturated pixels:",
      "unif.group":        "Uniformity",
      "unif.hint":         "Compares center vs corner medians (amp glow, gradients).",
      "unif.deltaMax":     "Max gradient (ADU):",
      "btn.analyze":       "Analyze",
      "btn.analyze.tt":    "Run the analysis on all darks",
      "btn.exportCsv":     "Export CSV...",
      "btn.exportCsv.tt":  "Export the metrics of the last analysis to a CSV file",
      "btn.exclusions":    "WBPP exclusions...",
      "btn.exclusions.tt": "List of darks to keep out of integration: .txt export or move to a rejected/ subdirectory",
      "btn.cancelRun":     "Cancel",
      "btn.cancelRun.tt":  "Stop the running analysis; frames already measured are kept",
      "btn.close":         "Close",
      "btn.defaults":      "Defaults",
      "btn.defaults.tt":   "Restore all detection thresholds to their default values",
      "msg.noFiles":       "No files to analyze.\nAdd dark frames first.",
      "err.open":          "Unable to open the file",
      "state.valid":       "Valid",
      "state.warning":     "Alert",
      "state.rejected":    "Rejected",
      "state.error":       "Error",
      "state.err":         "ERR",
      "tt.noAnomaly":      "No anomaly",
      "tt.error":          "Error: %1",
      "sum.valid":         "valid",
      "sum.warn":          "Alert(s)",
      "sum.crit":          "Rejected",
      "sum.fewFrames":     "statistical detection skipped (&lt; 3 readable darks)",
      "csv.caption":       "Export metrics to CSV",
      "csv.filter":        "CSV files",
      "filter.all":        "All files",
      "csv.done":          "Metrics exported:\n%1",
      "csv.doneLog":       "Metrics exported: %1",
      "csv.fail":          "CSV export failed:\n%1",
      "excl.none":         "No dark to exclude — 100% clean series.",

      // Analysis run + console report
      "run.start":         "Starting analysis of %1 darks...",
      "run.progress":      "Analyzing [%1/%2] ",
      "run.aborted":       "Analysis cancelled: %1 of %2 darks processed (kept).",
      "run.elapsed":       "Per-frame analysis completed in %1 s",
      "warn.keyword":      "Keyword %1 ignored: \"%2\" is not a number",
      "rep.title":         "DARK SERIES ANALYSIS",
      "rep.files":         "Files       : %1 FITS analyzed (%2 read successfully)",
      "rep.fewFramesWarn": "WARNING: statistical outlier detection did NOT run - fewer than 3 readable darks in the series. Only absolute, series-independent checks were applied (read error, temperature, saturation, spatial gradient). Series-relative checks (median, noise, hot pixels) were skipped.",
      "rep.params":        "Detected parameters:",
      "rep.gain":          "  Gain        : [%1]",
      "rep.offset":        "  Offset      : [%1]",
      "rep.expt":          "  Exposure    : [%1] s",
      "rep.settemp":       "  SET-TEMP    : [%1] °C",
      "rep.multiGain":     "  WARNING: multiple gains in the series",
      "rep.multiOffset":   "  WARNING: multiple offsets in the series",
      "rep.multiExpt":     "  WARNING: multiple exposure times in the series",
      "rep.tableTitle":    "PER-DARK METRICS TABLE",
      "rep.colFile":       "File",
      "rep.colTccd":       "T_ccd",
      "rep.colMedian":     "Median",
      "rep.colMeanClip":   "MeanClip",
      "rep.colMad":        "MAD",
      "rep.colHot":        "Hot>%1",
      "rep.colSat":        "Sat.",
      "rep.colState":      "Status",
      "rep.error":         " ERROR: %1",
      "rep.refsTitle":     "SERIES STATISTICAL REFERENCES",
      "rep.statMetric":    "Metric",
      "rep.statMedian":    "Median",
      "rep.statSigma":     "s (MAD)",
      "rep.statMin":       "Min",
      "rep.statMax":       "Max",
      "rep.statRange":     "Range",
      "rep.statClipMed":   "Clipped median (ADU)",
      "rep.statMad":       "Robust MAD (ADU)",
      "rep.statHot":       "Hot pixels > %1",
      "rep.statSat":       "Saturated pixels",
      "rep.statDelta":     "Corner Δ (ADU)",
      "rep.statTemp":      "CCD temperature (C)",
      "rep.alertsTitle":   "ALERTS - OUT-OF-SPEC DARKS (%1/%2)",
      "rep.noAnomaly":     "No anomaly detected. Homogeneous, good-quality series.",
      "rep.recoTitle":     "RECOMMENDATIONS",
      "rep.critList":      "%1 critical dark(s) to exclude from integration:",
      "rep.warnList":      "%1 dark(s) to review (potentially exclude):",
      "rep.warnAdvice":    "   -> These darks will probably be handled fine by a Winsorized\n      Sigma 3.0/4.0 rejection in WBPP, but you may exclude them\n      manually for extra cleanliness.",
      "rep.clean":         "100% homogeneous series — ready for integration without exclusions.",
      "rep.stackTitle":    "For integration:",
      "rep.stackTotal":    "  - %1 usable darks in total",
      "rep.stackClean":    "  - %1 perfectly clean darks",
      "rep.stackReco":     "  - Recommendation: Winsorized Sigma Clipping 3.0/4.0 in WBPP",
      "rep.stackNorm":     "  - Normalization: No normalization",
      "rep.stackOut":      "  - Output: float32 FITS or XISF",
      "rep.done":          "Analysis complete — %1 files processed",

      // Outlier flags
      "flag.readError":    "read error: %1",
      "flag.medianCrit":   "median strongly offset (%1 vs ref %2, d=%3 ADU)",
      "flag.medianWarn":   "median offset (%1 vs ref %2, d=%3 ADU%4)",
      "flag.medianStat":   "statistically offset median (%1 vs ref %2, %3s)",
      "flag.noiseWarn":    "abnormal noise (MAD=%1 vs ref %2, d=%3 ADU%4)",
      "flag.noiseStat":    "abnormal noise (MAD=%1 vs ref %2, %3s)",
      "flag.hotpx":        "unusual hot pixel count (%1 vs ref %2, %3s)",
      "flag.tempDrift":    "thermal drift (%1 °C)",
      "flag.saturation":   "massive saturation (%1 pixels)",
      "flag.uniformity":   "abnormal uniformity (corner Δ=%1 vs ref %2, %3s)",
      "flag.uniformityAbs": "high spatial gradient (corner Δ=%1 ADU)",
      "flag.sigmaSuffix":  ", %1s",

      // WBPP exclusion dialog
      "excl.title":        "WBPP exclusions",
      "excl.help":         "List of darks to keep out of integration. Copy it, export it to a .txt file, or move the files to a 'rejected' subdirectory so WBPP won't see them.",
      "excl.inclWarn":     "Include alerts (default: rejected only)",
      "excl.inclWarn.tt":  "Rejected (critical) darks are always listed. Check to also include warning-level darks.",
      "excl.count":        "%1 file(s) to exclude",
      "excl.movedCount":   " — %1 already moved",
      "excl.exportTxt":    "Export .txt...",
      "excl.exportTxt.tt": "Write the list (one path per line) to a text file",
      "excl.move":         "Move to rejected/...",
      "excl.move.tt":      "Move the listed files to a 'rejected' subdirectory next to the darks (with confirmation)",
      "excl.exportCaption": "Export the exclusion list",
      "txt.filter":        "Text files",
      "excl.exportDone":   "Exclusion list exported:\n%1",
      "excl.exportDoneLog": "Exclusion list exported: %1",
      "excl.exportFail":   "Export failed:\n%1",
      "excl.confirmMove":  "Move %1 file(s) to a 'rejected' subdirectory (created next to the darks)?\n\nMoved files will be removed from the analysis list.",
      "excl.exists":       "a file with the same name already exists in rejected/",
      "excl.movedLog":     "Moved: %1 -> %2",
      "excl.moveReport":   "%1 file(s) moved to rejected/",
      "excl.moveFailures": "\n\nFailures (%1):\n%2"
   },

   fr: {
      // Dialogue principal
      "help":              "Ajoutez des darks (FITS ou XISF), configurez les seuils, puis lancez l'analyse.",
      "lang.label":        "Langue :",
      "col.num":           "#",
      "col.file":          "Fichier",
      "col.temp":          "Temp.",
      "col.median":        "Médiane",
      "col.noise":         "Bruit",
      "col.hotpx":         "Hot px",
      "col.sat":           "Sat.",
      "col.unif":          "Δ coins",
      "col.state":         "Etat",
      "files.group":       "Darks",
      "btn.addFiles":      "Darks",
      "btn.addFiles.tt":   "Ajouter des fichiers FITS",
      "btn.addDir":        "Répertoire",
      "btn.addDir.tt":     "Ajouter tous les FITS d'un répertoire",
      "btn.remove":        "Supprimer",
      "btn.remove.tt":     "Supprimer les fichiers sélectionnés",
      "btn.clear":         "Tout vider",
      "btn.clear.tt":      "Supprimer tous les fichiers",
      "dlg.selectFiles":   "Sélectionner des darks",
      "dlg.darkFilter":    "Darks (FITS, XISF)",
      "dlg.fitsFilter":    "Fichiers FITS",
      "dlg.xisfFilter":    "Fichiers XISF",
      "dlg.selectDir":     "Sélectionner un répertoire de darks",
      "params.group":      "Seuils de détection",
      "temp.group":        "Température",
      "temp.hint":         "Écart toléré entre température de consigne et température capteur.",
      "temp.max":          "Écart max (°C) :",
      "median.group":      "Médiane",
      "median.hint":       "Détecte les darks dont le signal thermique diffère de la série.",
      "lbl.sigma":         "Sensibilité (sigma) :",
      "lbl.warnAdu":       "Alerte (ADU) :",
      "lbl.critAdu":       "Rejet (ADU) :",
      "noise.group":       "Bruit",
      "noise.hint":        "Détecte un bruit de lecture anormal (MAD de l'image).",
      "hotpx.group":       "Hot pixels",
      "hotpx.hint":        "Compte les pixels au-dessus du seuil et détecte les écarts.",
      "hotpx.threshold":   "Seuil (ADU) :",
      "sat.group":         "Saturation",
      "sat.hint":          "Nombre max de pixels saturés accepté par dark.",
      "sat.max":           "Pixels saturés max :",
      "unif.group":        "Uniformité",
      "unif.hint":         "Compare la médiane du centre à celle des coins (amp glow, gradients).",
      "unif.deltaMax":     "Gradient max (ADU) :",
      "btn.analyze":       "Analyser",
      "btn.analyze.tt":    "Lancer l'analyse de tous les darks",
      "btn.exportCsv":     "Exporter CSV...",
      "btn.exportCsv.tt":  "Exporter les métriques de la dernière analyse dans un fichier CSV",
      "btn.exclusions":    "Exclusions WBPP...",
      "btn.exclusions.tt": "Liste des darks à écarter de l'empilement : export .txt ou déplacement vers un sous-répertoire rejected/",
      "btn.cancelRun":     "Annuler",
      "btn.cancelRun.tt":  "Interrompre l'analyse en cours ; les trames déjà mesurées sont conservées",
      "btn.close":         "Fermer",
      "btn.defaults":      "Défauts",
      "btn.defaults.tt":   "Restaurer tous les seuils de détection à leurs valeurs par défaut",
      "msg.noFiles":       "Aucun fichier à analyser.\nAjoutez des darks d'abord.",
      "err.open":          "Impossible d'ouvrir le fichier",
      "state.valid":       "Valide",
      "state.warning":     "Alerte",
      "state.rejected":    "Rejet",
      "state.error":       "Erreur",
      "state.err":         "ERR",
      "tt.noAnomaly":      "Aucune anomalie",
      "tt.error":          "Erreur : %1",
      "sum.valid":         "valide(s)",
      "sum.warn":          "alerte(s)",
      "sum.crit":          "rejet(s)",
      "sum.fewFrames":     "détection statistique ignorée (&lt; 3 darks lisibles)",
      "csv.caption":       "Exporter les métriques en CSV",
      "csv.filter":        "Fichiers CSV",
      "filter.all":        "Tous les fichiers",
      "csv.done":          "Métriques exportées :\n%1",
      "csv.doneLog":       "Métriques exportées : %1",
      "csv.fail":          "Échec de l'export CSV :\n%1",
      "excl.none":         "Aucun dark à exclure — série 100% propre.",

      // Analyse + rapport console
      "run.start":         "Début de l'analyse de %1 darks...",
      "run.progress":      "Analyse [%1/%2] ",
      "run.aborted":       "Analyse annulée : %1 sur %2 darks traités (conservés).",
      "run.elapsed":       "Analyse individuelle terminée en %1 s",
      "warn.keyword":      "Mot-clé %1 ignoré : « %2 » n'est pas un nombre",
      "rep.title":         "ANALYSE DE SERIE DE DARKS",
      "rep.files":         "Fichiers    : %1 FITS analysés (%2 lus avec succès)",
      "rep.fewFramesWarn": "ATTENTION : la détection statistique des outliers n'a PAS été exécutée - moins de 3 darks lisibles dans la série. Seuls les contrôles absolus, indépendants de la série, ont été appliqués (erreur de lecture, température, saturation, gradient spatial). Les contrôles relatifs à la série (médiane, bruit, pixels chauds) ont été ignorés.",
      "rep.params":        "Paramètres détectés :",
      "rep.gain":          "  Gain        : [%1]",
      "rep.offset":        "  Offset      : [%1]",
      "rep.expt":          "  Durée       : [%1] s",
      "rep.settemp":       "  SET-TEMP    : [%1] °C",
      "rep.multiGain":     "  ATTENTION : plusieurs gains dans la série",
      "rep.multiOffset":   "  ATTENTION : plusieurs offsets dans la série",
      "rep.multiExpt":     "  ATTENTION : plusieurs durées dans la série",
      "rep.tableTitle":    "TABLEAU DES METRIQUES PAR DARK",
      "rep.colFile":       "Fichier",
      "rep.colTccd":       "T_ccd",
      "rep.colMedian":     "Mediane",
      "rep.colMeanClip":   "MeanClip",
      "rep.colMad":        "MAD",
      "rep.colHot":        "Hot>%1",
      "rep.colSat":        "Sat.",
      "rep.colState":      "Etat",
      "rep.error":         " ERREUR : %1",
      "rep.refsTitle":     "REFERENCES STATISTIQUES DE LA SERIE",
      "rep.statMetric":    "Metrique",
      "rep.statMedian":    "Mediane",
      "rep.statSigma":     "s (MAD)",
      "rep.statMin":       "Min",
      "rep.statMax":       "Max",
      "rep.statRange":     "Etendue",
      "rep.statClipMed":   "Médiane clippée (ADU)",
      "rep.statMad":       "MAD robuste (ADU)",
      "rep.statHot":       "Hot pixels > %1",
      "rep.statSat":       "Pixels saturés",
      "rep.statDelta":     "Δ coins (ADU)",
      "rep.statTemp":      "Température CCD (C)",
      "rep.alertsTitle":   "ALERTES - DARKS HORS NORME (%1/%2)",
      "rep.noAnomaly":     "Aucune anomalie détectée. Série homogène et de qualité.",
      "rep.recoTitle":     "RECOMMANDATIONS",
      "rep.critList":      "%1 dark(s) critique(s) à exclure absolument de l'empilement :",
      "rep.warnList":      "%1 dark(s) à examiner (potentiellement à exclure) :",
      "rep.warnAdvice":    "   -> Ces darks seront probablement bien gérés par une réjection\n      Winsorized Sigma 3.0/4.0 dans WBPP, mais tu peux les exclure\n      manuellement pour plus de propreté.",
      "rep.clean":         "Série 100% homogène — prête pour empilement sans exclusion.",
      "rep.stackTitle":    "Pour l'empilement :",
      "rep.stackTotal":    "  - %1 darks utilisables au total",
      "rep.stackClean":    "  - %1 darks totalement propres",
      "rep.stackReco":     "  - Recommandation : Winsorized Sigma Clipping 3.0/4.0 dans WBPP",
      "rep.stackNorm":     "  - Normalization : No normalization",
      "rep.stackOut":      "  - Output : float32 FITS ou XISF",
      "rep.done":          "Analyse terminée — %1 fichiers traités",

      // Alertes de détection
      "flag.readError":    "erreur lecture : %1",
      "flag.medianCrit":   "médiane très décalée (%1 vs ref %2, d=%3 ADU)",
      "flag.medianWarn":   "médiane décalée (%1 vs ref %2, d=%3 ADU%4)",
      "flag.medianStat":   "médiane statistiquement décalée (%1 vs ref %2, %3s)",
      "flag.noiseWarn":    "bruit anormal (MAD=%1 vs ref %2, d=%3 ADU%4)",
      "flag.noiseStat":    "bruit anormal (MAD=%1 vs ref %2, %3s)",
      "flag.hotpx":        "hot pixels inhabituel(s) (%1 vs ref %2, %3s)",
      "flag.tempDrift":    "dérive thermique (%1 °C)",
      "flag.saturation":   "saturation massive (%1 pixels)",
      "flag.uniformity":   "uniformité anormale (Δ coins=%1 vs ref %2, %3s)",
      "flag.uniformityAbs": "gradient spatial élevé (Δ coins=%1 ADU)",
      "flag.sigmaSuffix":  ", %1s",

      // Fenêtre d'exclusions WBPP
      "excl.title":        "Exclusions WBPP",
      "excl.help":         "Liste des darks à écarter de l'empilement. Copiez-la, exportez-la en .txt, ou déplacez les fichiers dans un sous-répertoire 'rejected' pour que WBPP ne les voie plus.",
      "excl.inclWarn":     "Inclure les alertes (par défaut : rejets seuls)",
      "excl.inclWarn.tt":  "Les rejets (critiques) sont toujours listés. Cochez pour ajouter les darks en alerte (warning).",
      "excl.count":        "%1 fichier(s) à exclure",
      "excl.movedCount":   " — %1 déjà déplacé(s)",
      "excl.exportTxt":    "Exporter .txt...",
      "excl.exportTxt.tt": "Écrire la liste (un chemin par ligne) dans un fichier texte",
      "excl.move":         "Déplacer vers rejected/...",
      "excl.move.tt":      "Déplacer les fichiers listés dans un sous-répertoire 'rejected' à côté des darks (avec confirmation)",
      "excl.exportCaption": "Exporter la liste d'exclusion",
      "txt.filter":        "Fichiers texte",
      "excl.exportDone":   "Liste d'exclusion exportée :\n%1",
      "excl.exportDoneLog": "Liste d'exclusion exportée : %1",
      "excl.exportFail":   "Échec de l'export :\n%1",
      "excl.confirmMove":  "Déplacer %1 fichier(s) vers un sous-répertoire 'rejected' (créé à côté des darks) ?\n\nLes fichiers déplacés seront retirés de la liste d'analyse.",
      "excl.exists":       "un fichier du même nom existe déjà dans rejected/",
      "excl.movedLog":     "Déplacé : %1 -> %2",
      "excl.moveReport":   "%1 fichier(s) déplacé(s) vers rejected/",
      "excl.moveFailures": "\n\nÉchecs (%1) :\n%2"
   }
};

// Language codes/names in ComboBox item order
var LANG_CODES = ["en", "fr"];
var LANG_NAMES = ["English", "Français"];

var gLanguage = "en";  // default; overridden by the saved setting

function loadParamsFromSettings(params)
{
   // Overrides params with the values saved in a previous session.
   // Only keys known to DEFAULT_PARAMS are read.
   for (var key in DEFAULT_PARAMS) {
      var v = Settings.read(SETTINGS_KEY_BASE + "/" + key, DataType.Double);
      if (Settings.lastReadOK && v !== null && isFinite(v))
         params[key] = v;
   }
}

function saveParamsToSettings(params)
{
   for (var key in DEFAULT_PARAMS)
      Settings.write(SETTINGS_KEY_BASE + "/" + key, DataType.Double, params[key]);
}

function loadLanguageSetting()
{
   var lang = Settings.read(SETTINGS_KEY_BASE + "/language", DataType.String);
   if (Settings.lastReadOK && lang && STRINGS[lang] !== undefined)
      gLanguage = lang;
}

function saveLanguageSetting()
{
   Settings.write(SETTINGS_KEY_BASE + "/language", DataType.String, gLanguage);
}

function tr(key)
{
   var table = STRINGS[gLanguage];
   var s = (table && table[key] !== undefined) ? table[key] : STRINGS.en[key];
   if (s === undefined) return key;
   // split/join instead of replace(): replaces every occurrence and is
   // immune to '$' patterns in the substituted values
   for (var i = 1; i < arguments.length; ++i)
      s = s.split("%" + i).join(String(arguments[i]));
   return s;
}


// ============================================================================
// HELPERS — STATISTICS ON JS ARRAYS
// ============================================================================

function arrayMedian(arr)
{
   if (arr.length === 0) return 0;
   var sorted = arr.slice().sort(function(a, b) { return a - b; });
   var mid = Math.floor(sorted.length / 2);
   if (sorted.length % 2 !== 0)
      return sorted[mid];
   return (sorted[mid - 1] + sorted[mid]) / 2.0;
}

function arrayMAD(arr)
{
   // MAD normalized x1.4826 (sigma-equivalent, like astropy's mad_std)
   var med = arrayMedian(arr);
   var deviations = [];
   for (var i = 0; i < arr.length; ++i)
      deviations.push(Math.abs(arr[i] - med));
   return arrayMedian(deviations) * 1.4826;
}

function arrayMin(arr)
{
   var m = arr[0];
   for (var i = 1; i < arr.length; ++i)
      if (arr[i] < m) m = arr[i];
   return m;
}

function arrayMax(arr)
{
   var m = arr[0];
   for (var i = 1; i < arr.length; ++i)
      if (arr[i] > m) m = arr[i];
   return m;
}

function uniqueValues(arr)
{
   var seen = {};
   var result = [];
   for (var i = 0; i < arr.length; ++i) {
      var key = String(arr[i]);
      if (!seen[key]) {
         seen[key] = true;
         result.push(arr[i]);
      }
   }
   return result.sort(function(a, b) { return a - b; });
}

function padRight(str, len)
{
   str = String(str);
   while (str.length < len) str += ' ';
   return str;
}

function padLeft(str, len)
{
   str = String(str);
   while (str.length < len) str = ' ' + str;
   return str;
}

function formatNumber(val, decimals)
{
   if (val === null || val === undefined) return "N/A";
   return val.toFixed(decimals);
}

function truncateFilename(name, maxLen)
{
   if (name.length <= maxLen) return name;
   var half = Math.floor((maxLen - 3) / 2);
   return name.substring(0, half) + "..." + name.substring(name.length - half);
}


// ============================================================================
// FITS KEYWORD READING
// ============================================================================

function numericKeyword(kw)
{
   // Value of a numeric FITS keyword, or null when there is none.
   // parseFloat() alone is not enough: FITS allows D as the exponent letter,
   // and parseFloat("3.0D+02") is 3, not 300. The text is read first because
   // not every PixInsight version is known to convert D exponents itself.
   var val = kw.strippedValue.trim();
   if (val.length === 0)
      return null;
   // A unit may follow the number ("300 s")
   var m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][+-]?\d+)?)(?:\s|$)/.exec(val);
   var num = m ? parseFloat(m[1].replace(/[dD]/, "E")) : NaN;
   if (isFinite(num))
      return num;
   if (kw.isNumeric && isFinite(kw.numericValue))
      return kw.numericValue;

   console.warningln(tr("warn.keyword", kw.name.trim(), val));
   return null;
}

function readFITSKeywordsFromWindow(window)
{
   // Reads FITS keywords straight from the open ImageWindow
   // (PI already extracts them when opening the file)
   var result = {
      gain: null,
      offset: null,
      exptime: null,
      setTemp: null,
      ccdTemp: null,
      readoutMode: null,
      imageType: null,
      dateObs: null,
      bayerPat: null
   };

   try {
      var keywords = window.keywords;
      for (var i = 0; i < keywords.length; ++i) {
         var kw = keywords[i];
         var name = kw.name.trim();
         // strippedValue removes the quotes of FITS string values
         var val = kw.strippedValue.trim();

         switch (name) {
            case "GAIN":     result.gain = numericKeyword(kw); break;
            case "OFFSET":   result.offset = numericKeyword(kw); break;
            case "EXPTIME":  result.exptime = numericKeyword(kw); break;
            case "EXPOSURE": if (result.exptime === null) result.exptime = numericKeyword(kw); break;
            case "SET-TEMP": result.setTemp = numericKeyword(kw); break;
            case "CCD-TEMP": result.ccdTemp = numericKeyword(kw); break;
            case "READOUTM": result.readoutMode = val; break;
            case "IMAGETYP": result.imageType = val; break;
            case "DATE-OBS": result.dateObs = val; break;
            case "BAYERPAT": result.bayerPat = val; break;
         }
      }
   }
   catch (e) {
      console.warningln("Error reading keywords: " + e.message);
   }

   return result;
}


// ============================================================================
// SINGLE DARK FRAME ANALYSIS
// ============================================================================

function analyzeSingleDark(filePath, params)
{
   var filename = File.extractName(filePath) + File.extractExtension(filePath);

   var metrics = {
      filepath: filePath,
      filename: filename,
      error: null,
      gain: null,
      offset: null,
      exptime: null,
      setTemp: null,
      ccdTemp: null,
      readoutMode: null,
      imageType: null,
      dateObs: null,
      bayerPat: null,
      width: 0,
      height: 0,
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      mad: 0,
      meanClip: 0,
      medianClip: 0,
      stdClip: 0,
      nHot1k: 0,
      nHot5k: 0,
      nHot10k: 0,
      nSaturated: 0,
      nZero: 0,
      tempDeviation: null,
      centreMedian: null,
      maxCornerDelta: null,
      flags: [],
      severity: "ok"
   };

   // Open the image
   var windows;
   try {
      windows = ImageWindow.open(filePath);
   }
   catch (e) {
      metrics.error = e.message;
      return metrics;
   }

   if (windows.length === 0) {
      metrics.error = tr("err.open");
      return metrics;
   }

   var window = windows[0];
   var image = window.mainView.image;

   // Read the FITS keywords from the open window
   var kw = readFITSKeywordsFromWindow(window);
   metrics.gain = kw.gain;
   metrics.offset = kw.offset;
   metrics.exptime = kw.exptime;
   metrics.setTemp = kw.setTemp;
   metrics.ccdTemp = kw.ccdTemp;
   metrics.readoutMode = kw.readoutMode;
   metrics.imageType = kw.imageType;
   metrics.dateObs = kw.dateObs;
   metrics.bayerPat = kw.bayerPat;

   try {
      // Dimensions
      metrics.width = image.width;
      metrics.height = image.height;

      // Multi-channel image (debayered CFA?): use channel 0
      if (image.numberOfChannels > 1)
         image.selectedChannel = 0;

      // --- Basic statistics (through PI's C++ engine) ---
      // All PI values are in [0,1]; converted to ADU x65535

      metrics.min = image.minimum() * SCALE;
      metrics.max = image.maximum() * SCALE;
      metrics.mean = image.mean() * SCALE;
      metrics.median = image.median() * SCALE;
      metrics.stdDev = image.stdDev() * SCALE;

      // --- 16-bit histogram (single C++ pass) ---
      // Used for the exact MAD below and the hot pixel counts
      var histogram = computeHistogramCounts(image);

      // --- Exact robust MAD from the histogram ---
      // The former avgDev*1.2533 approximation is only valid for a
      // Gaussian distribution: hot pixel tails inflate avgDev. Walking
      // the histogram outward from the exact median gives the true MAD,
      // like astropy's mad_std.
      metrics.mad = histogramMAD(histogram, metrics.median);

      // --- Clipped statistics (iterative, like astropy) ---
      // Seeded with the robust median/MAD, then iterated to convergence
      var clipped = iterativeClippedStats(image, metrics.median,
         metrics.mad > 0 ? metrics.mad : metrics.stdDev);
      metrics.meanClip = clipped.mean;
      metrics.medianClip = clipped.median;
      metrics.stdClip = clipped.std;

      // --- Hot pixel counting through the histogram ---
      metrics.nHot1k = sumBinsAbove(histogram, 1000);
      metrics.nHot5k = sumBinsAbove(histogram, Math.round(params.hotPixelThresholdADU));
      metrics.nHot10k = sumBinsAbove(histogram, 10000);
      metrics.nSaturated = sumBinsAbove(histogram, 65500);
      metrics.nZero = histogram[0];

      // --- Temperature deviation ---
      if (metrics.setTemp !== null && metrics.ccdTemp !== null) {
         metrics.tempDeviation = Math.abs(metrics.ccdTemp - metrics.setTemp);
      }

      // --- Spatial uniformity (center + 4 corners) ---
      var ps = params.patchSize;
      var h = image.height;
      var w = image.width;

      if (h > ps * 2 && w > ps * 2) {
         // Center
         var cx = Math.floor(w / 2 - ps / 2);
         var cy = Math.floor(h / 2 - ps / 2);
         var centreMedian = patchMedian(image, cx, cy, ps, ps);

         // 4 corners
         var corners = [
            patchMedian(image, 0, 0, ps, ps),
            patchMedian(image, w - ps, 0, ps, ps),
            patchMedian(image, 0, h - ps, ps, ps),
            patchMedian(image, w - ps, h - ps, ps, ps)
         ];

         metrics.centreMedian = centreMedian * SCALE;
         var maxCorner = arrayMax(corners);
         metrics.maxCornerDelta = (maxCorner - centreMedian) * SCALE;
      }

   }
   catch (e) {
      metrics.error = e.message;
   }

   // Close the image immediately to free memory
   window.forceClose();

   return metrics;
}


// ============================================================================
// IMAGE STATISTICS HELPERS
// ============================================================================

function computeHistogramCounts(image)
{
   // Builds a 16-bit histogram (65536 bins) through PJSR's Histogram class.
   // Returns a JS array where index = ADU value, value = pixel count
   var resolution = 65536;
   var counts = new Array(resolution);
   for (var i = 0; i < resolution; ++i) counts[i] = 0;

   try {
      var H = new Histogram(resolution);
      H.generate(image);
      for (var i = 0; i < resolution; ++i)
         counts[i] = H.count(i);
   }
   catch (e) {
      // Fallback: rebuild the histogram manually, pixel by pixel, if the
      // Histogram class is not available in this form
      console.warningln("Histogram API: " + e.message + " - trying fallback...");
      try {
         for (var y = 0; y < image.height; ++y) {
            for (var x = 0; x < image.width; ++x) {
               var val = Math.round(image.sample(x, y) * 65535);
               if (val >= 0 && val < resolution)
                  counts[val]++;
            }
            // Keep the UI alive every few hundred rows
            if (y % 500 === 0)
               CoreApplication.processEvents();
         }
      }
      catch (e2) {
         console.warningln("Histogram fallback failed: " + e2.message);
      }
   }

   return counts;
}

function sumBinsAbove(histogram, threshold)
{
   var count = 0;
   for (var b = threshold; b < histogram.length; ++b)
      count += histogram[b];
   return count;
}

function histogramMAD(histogram, median)
{
   // Exact median absolute deviation from a histogram: walk outward from
   // the median bin, accumulating pixel counts, until half of the pixels
   // are within the current deviation. That deviation is the MAD.
   // x1.4826 makes it sigma-equivalent (like astropy's mad_std).
   var total = 0;
   for (var i = 0; i < histogram.length; ++i)
      total += histogram[i];
   if (total === 0) return 0;

   var m = Math.round(median);
   if (m < 0) m = 0;
   if (m > histogram.length - 1) m = histogram.length - 1;

   var half = total / 2;
   var acc = histogram[m];
   var maxDev = Math.max(m, histogram.length - 1 - m);
   for (var d = 1; d <= maxDev; ++d) {
      if (acc >= half)
         return (d - 1) * 1.4826;
      var lo = m - d;
      var hi = m + d;
      if (lo >= 0) acc += histogram[lo];
      if (hi < histogram.length) acc += histogram[hi];
   }
   return maxDev * 1.4826;
}

function patchMedian(image, x0, y0, w, h)
{
   image.selectedRect = new Rect(x0, y0, x0 + w, y0 + h);
   var med = image.median();
   image.resetSelections();
   return med;
}

function iterativeClippedStats(image, startCenter, startSigma)
{
   // Iterative sigma clipping like astropy's sigma_clipped_stats: clip at
   // center +/- 3*sigma, recompute median/std on the surviving pixels,
   // tighten the bounds and repeat until convergence (max 5 iterations).
   // The single-pass version underestimated how much the hot pixel tails
   // widen the first set of bounds.
   var result = { mean: 0, median: 0, std: 0 };

   if (startSigma <= 0) {
      // Degenerate (constant) distribution: nothing to clip
      result.mean = image.mean() * SCALE;
      result.median = image.median() * SCALE;
      result.std = image.stdDev() * SCALE;
      return result;
   }

   var center = startCenter;
   var sigma = startSigma;
   var prevLow = null, prevHigh = null;

   image.rangeClippingEnabled = true;
   try {
      for (var it = 0; it < 5; ++it) {
         var clipLow = (center - 3.0 * sigma) / SCALE;
         var clipHigh = (center + 3.0 * sigma) / SCALE;
         if (clipLow < 0) clipLow = 0;
         if (clipHigh > 1) clipHigh = 1;
         if (clipLow === prevLow && clipHigh === prevHigh)
            break;  // bounds stable: converged
         prevLow = clipLow;
         prevHigh = clipHigh;

         image.rangeClipLow = clipLow;
         image.rangeClipHigh = clipHigh;
         result.mean = image.mean() * SCALE;
         result.median = image.median() * SCALE;
         result.std = image.stdDev() * SCALE;

         center = result.median;
         sigma = result.std;
         if (sigma <= 0)
            break;  // everything identical inside the bounds
      }
   }
   finally {
      // Always restore unclipped statistics for the caller
      image.rangeClippingEnabled = false;
   }

   return result;
}


// ============================================================================
// OUTLIER DETECTION
// ============================================================================

function detectOutliers(allMetrics, params)
{
   // Keep only valid metrics
   var valid = [];
   for (var i = 0; i < allMetrics.length; ++i) {
      if (allMetrics[i].error === null)
         valid.push(allMetrics[i]);
   }

   if (valid.length < 3) {
      // Not enough frames for a statistical (series-relative) detection: the
      // series references (median/MAD/hot-pixel/uniformity) require at least
      // 3 readable darks. Those relative checks are skipped, but the absolute,
      // series-INDEPENDENT checks still run so a broken frame is never silently
      // reported as valid. Same params/logic as the absolute checks in the main
      // flagging loop below (read error, temperature setpoint, saturation,
      // absolute spatial gradient); relative checks are intentionally omitted.
      for (var i = 0; i < allMetrics.length; ++i) {
         var m = allMetrics[i];
         var flags = [];
         var severity = "ok";

         if (m.error !== null) {
            flags.push(tr("flag.readError", m.error));
            m.flags = flags;
            m.severity = "critical";
            continue;
         }

         // --- Absolute spatial uniformity check (amp glow, gradients) ---
         if (m.maxCornerDelta !== null &&
             Math.abs(m.maxCornerDelta) > params.uniformityDeltaMax) {
            flags.push(tr("flag.uniformityAbs", m.maxCornerDelta.toFixed(1)));
            if (severity !== "critical") severity = "warning";
         }

         // --- Temperature check (per-frame deviation from setpoint) ---
         if (m.tempDeviation !== null && m.tempDeviation > params.tempDeviationMax) {
            flags.push(tr("flag.tempDrift", m.tempDeviation.toFixed(2)));
            severity = "critical";
         }

         // --- Massive saturation check ---
         if (m.nSaturated > params.saturatedPixelsMax) {
            flags.push(tr("flag.saturation", m.nSaturated));
            severity = "critical";
         }

         m.flags = flags;
         m.severity = severity;
      }
      return { metrics: allMetrics, refs: null };
   }

   // Series references
   var medians = [], mads = [], hotpx = [], deltas = [];
   for (var i = 0; i < valid.length; ++i) {
      medians.push(valid[i].medianClip);
      mads.push(valid[i].mad);
      hotpx.push(valid[i].nHot5k);
      if (valid[i].maxCornerDelta !== null)
         deltas.push(valid[i].maxCornerDelta);
   }

   var refMedian = arrayMedian(medians);
   var refMedianMad = arrayMAD(medians);
   var refMad = arrayMedian(mads);
   var refMadMad = arrayMAD(mads);
   var refHotpx = arrayMedian(hotpx);
   var refHotpxMad = arrayMAD(hotpx);
   // Uniformity reference only when enough frames provide the metric
   var refDelta = (deltas.length >= 3) ? arrayMedian(deltas) : null;
   var refDeltaMad = (deltas.length >= 3) ? arrayMAD(deltas) : null;

   // Anti-quantization floors (fallback when dispersion is ~0)
   var effectiveMedianDisp = Math.max(refMedianMad, 1.0);
   var effectiveMadDisp = Math.max(refMadMad, 0.5);
   var effectiveHotpxDisp = Math.max(refHotpxMad, refHotpx * 0.003, 1.0);
   var effectiveDeltaDisp = (refDelta !== null) ? Math.max(refDeltaMad, 2.0) : null;

   // Flag each dark
   for (var i = 0; i < allMetrics.length; ++i) {
      var m = allMetrics[i];
      var flags = [];
      var severity = "ok";

      if (m.error !== null) {
         flags.push(tr("flag.readError", m.error));
         severity = "critical";
         m.flags = flags;
         m.severity = severity;
         continue;
      }

      // --- Median check (thermal signal) ---
      var medianAbsDev = Math.abs(m.medianClip - refMedian);
      var zMedian = medianAbsDev / effectiveMedianDisp;
      var zMedianMeaningful = refMedianMad > 0.5;

      if (medianAbsDev > params.medianAbsDeviationCrit) {
         flags.push(tr("flag.medianCrit", m.medianClip.toFixed(1),
            refMedian.toFixed(1), medianAbsDev.toFixed(0)));
         severity = "critical";
      }
      else if (medianAbsDev > params.medianAbsDeviationWarn) {
         var sigmaSuffix = zMedianMeaningful ?
            tr("flag.sigmaSuffix", zMedian.toFixed(1)) : "";
         flags.push(tr("flag.medianWarn", m.medianClip.toFixed(1),
            refMedian.toFixed(1), medianAbsDev.toFixed(0), sigmaSuffix));
         if (severity !== "critical") severity = "warning";
      }
      else if (zMedian > params.outlierSigmaMedian && zMedianMeaningful) {
         flags.push(tr("flag.medianStat", m.medianClip.toFixed(1),
            refMedian.toFixed(1), zMedian.toFixed(1)));
         if (severity !== "critical") severity = "warning";
      }

      // --- MAD check (abnormal noise) ---
      var madAbsDev = Math.abs(m.mad - refMad);
      var zMad = madAbsDev / effectiveMadDisp;
      var zMadMeaningful = refMadMad > 0.5;

      if (madAbsDev > params.madAbsDeviationWarn) {
         var sigmaSuffix2 = zMadMeaningful ?
            tr("flag.sigmaSuffix", zMad.toFixed(1)) : "";
         flags.push(tr("flag.noiseWarn", m.mad.toFixed(1),
            refMad.toFixed(1), madAbsDev.toFixed(1), sigmaSuffix2));
         if (severity !== "critical") severity = "warning";
      }
      else if (zMad > params.outlierSigmaMad && zMadMeaningful) {
         flags.push(tr("flag.noiseStat", m.mad.toFixed(1),
            refMad.toFixed(1), zMad.toFixed(1)));
         if (severity !== "critical") severity = "warning";
      }

      // --- Hot pixel check ---
      var zHotpx = Math.abs(m.nHot5k - refHotpx) / effectiveHotpxDisp;
      if (zHotpx > params.outlierSigmaHotpx) {
         flags.push(tr("flag.hotpx", m.nHot5k, Math.round(refHotpx),
            zHotpx.toFixed(1)));
         if (severity !== "critical") severity = "warning";
      }

      // --- Spatial uniformity check (amp glow, gradients, light leaks) ---
      // The statistical test only runs when the series has a natural
      // dispersion (refDeltaMad > 0.5): ADC quantization makes the deltas
      // take a handful of discrete values, so a zero MAD would turn a
      // single quantization step into a huge z-score (same pitfall as
      // the median check).
      if (m.maxCornerDelta !== null) {
         var zDeltaMeaningful = (refDeltaMad !== null) && (refDeltaMad > 0.5);
         if (Math.abs(m.maxCornerDelta) > params.uniformityDeltaMax) {
            flags.push(tr("flag.uniformityAbs", m.maxCornerDelta.toFixed(1)));
            if (severity !== "critical") severity = "warning";
         }
         else if (refDelta !== null && zDeltaMeaningful) {
            var zDelta = Math.abs(m.maxCornerDelta - refDelta) / effectiveDeltaDisp;
            if (zDelta > params.outlierSigmaUniformity) {
               flags.push(tr("flag.uniformity", m.maxCornerDelta.toFixed(1),
                  refDelta.toFixed(1), zDelta.toFixed(1)));
               if (severity !== "critical") severity = "warning";
            }
         }
      }

      // --- Temperature check ---
      if (m.tempDeviation !== null && m.tempDeviation > params.tempDeviationMax) {
         flags.push(tr("flag.tempDrift", m.tempDeviation.toFixed(2)));
         severity = "critical";
      }

      // --- Massive saturation check ---
      if (m.nSaturated > params.saturatedPixelsMax) {
         flags.push(tr("flag.saturation", m.nSaturated));
         severity = "critical";
      }

      m.flags = flags;
      m.severity = severity;
   }

   var refs = {
      refMedian: refMedian,
      refMedianMad: refMedianMad,
      refMad: refMad,
      refMadMad: refMadMad,
      refHotpx: refHotpx,
      refHotpxMad: refHotpxMad,
      refDelta: refDelta,
      refDeltaMad: refDeltaMad
   };

   return { metrics: allMetrics, refs: refs };
}


// ============================================================================
// CONSOLE REPORT
// ============================================================================

function generateConsoleReport(allMetrics, refs, params)
{
   var valid = [];
   for (var i = 0; i < allMetrics.length; ++i) {
      if (allMetrics[i].error === null) valid.push(allMetrics[i]);
   }

   var sep = "====================================================================================================";
   var sep2 = "----------------------------------------------------------------------------------------------------";

   // --- Header ---
   console.writeln("");
   console.writeln(sep);
   console.writeln(tr("rep.title"));
   console.writeln(sep);
   console.writeln(tr("rep.files", allMetrics.length, valid.length));

   // Statistical detection is skipped below 3 readable darks (refs === null):
   // make the missing series-relative analysis explicit instead of silently
   // reporting everything as valid.
   if (refs === null) {
      console.writeln("");
      console.warningln(tr("rep.fewFramesWarn"));
   }

   if (valid.length > 0) {
      // Series consistency
      var gains = [], offsets = [], exptimes = [], temps = [];
      for (var i = 0; i < valid.length; ++i) {
         if (valid[i].gain !== null) gains.push(valid[i].gain);
         if (valid[i].offset !== null) offsets.push(valid[i].offset);
         if (valid[i].exptime !== null) exptimes.push(valid[i].exptime);
         if (valid[i].setTemp !== null) temps.push(valid[i].setTemp);
      }

      console.writeln("");
      console.writeln(tr("rep.params"));
      console.writeln(tr("rep.gain", uniqueValues(gains).join(", ")));
      console.writeln(tr("rep.offset", uniqueValues(offsets).join(", ")));
      console.writeln(tr("rep.expt", uniqueValues(exptimes).join(", ")));
      console.writeln(tr("rep.settemp", uniqueValues(temps).join(", ")));

      if (uniqueValues(gains).length > 1)
         console.warningln(tr("rep.multiGain"));
      if (uniqueValues(offsets).length > 1)
         console.warningln(tr("rep.multiOffset"));
      if (uniqueValues(exptimes).length > 1)
         console.warningln(tr("rep.multiExpt"));
   }

   // --- Main table ---
   console.writeln("");
   console.writeln(sep);
   console.writeln(tr("rep.tableTitle"));
   console.writeln(sep);

   console.writeln(
      padRight("#", 4) +
      padRight(tr("rep.colFile"), 35) +
      padRight(tr("rep.colTccd"), 7) +
      padRight(tr("rep.colMedian"), 9) +
      padRight(tr("rep.colMeanClip"), 10) +
      padRight(tr("rep.colMad"), 7) +
      padRight(tr("rep.colHot", Math.round(params.hotPixelThresholdADU)), 10) +
      padRight(tr("rep.colSat"), 6) +
      padRight(tr("rep.colState"), 10)
   );
   console.writeln(sep2);

   // Sort by observation date
   var sorted = allMetrics.slice().sort(function(a, b) {
      var da = a.dateObs || "";
      var db = b.dateObs || "";
      return da < db ? -1 : da > db ? 1 : 0;
   });

   for (var i = 0; i < sorted.length; ++i) {
      var m = sorted[i];
      var num = padRight(String(i + 1), 4);
      var fname = padRight(truncateFilename(m.filename, 34), 35);

      if (m.error !== null) {
         console.writeln(num + fname + tr("rep.error", m.error));
         continue;
      }

      var ccdT = (m.ccdTemp !== null) ? m.ccdTemp.toFixed(2) : "N/A";
      var sevSymbol = m.severity === "ok" ? "OK" :
                      m.severity === "warning" ? "WARN" : "CRIT";

      console.writeln(
         num +
         fname +
         padRight(ccdT, 7) +
         padRight(m.median.toFixed(1), 9) +
         padRight(m.meanClip.toFixed(2), 10) +
         padRight(m.mad.toFixed(1), 7) +
         padRight(String(m.nHot5k), 10) +
         padRight(String(m.nSaturated), 6) +
         sevSymbol
      );
   }

   // --- Reference statistics ---
   if (refs !== null) {
      console.writeln("");
      console.writeln(sep);
      console.writeln(tr("rep.refsTitle"));
      console.writeln(sep);

      console.writeln("");
      console.writeln(
         padRight(tr("rep.statMetric"), 25) +
         padLeft(tr("rep.statMedian"), 12) +
         padLeft(tr("rep.statSigma"), 10) +
         padLeft(tr("rep.statMin"), 10) +
         padLeft(tr("rep.statMax"), 10) +
         padLeft(tr("rep.statRange"), 10)
      );
      console.writeln(sep2.substring(0, 77));

      var statRows = [
         { name: tr("rep.statClipMed"), vals: [] },
         { name: tr("rep.statMad"), vals: [] },
         { name: tr("rep.statHot", Math.round(params.hotPixelThresholdADU)), vals: [] },
         { name: tr("rep.statSat"), vals: [] }
      ];

      for (var i = 0; i < valid.length; ++i) {
         statRows[0].vals.push(valid[i].medianClip);
         statRows[1].vals.push(valid[i].mad);
         statRows[2].vals.push(valid[i].nHot5k);
         statRows[3].vals.push(valid[i].nSaturated);
      }

      // Spatial uniformity (only frames providing the metric)
      var deltaRow = { name: tr("rep.statDelta"), vals: [] };
      for (var i = 0; i < valid.length; ++i) {
         if (valid[i].maxCornerDelta !== null)
            deltaRow.vals.push(valid[i].maxCornerDelta);
      }
      if (deltaRow.vals.length > 0)
         statRows.push(deltaRow);

      for (var r = 0; r < statRows.length; ++r) {
         var v = statRows[r].vals;
         console.writeln(
            padRight(statRows[r].name, 25) +
            padLeft(arrayMedian(v).toFixed(2), 12) +
            padLeft(arrayMAD(v).toFixed(2), 10) +
            padLeft(arrayMin(v).toFixed(2), 10) +
            padLeft(arrayMax(v).toFixed(2), 10) +
            padLeft((arrayMax(v) - arrayMin(v)).toFixed(2), 10)
         );
      }

      // Temperature
      var tempsCcd = [];
      for (var i = 0; i < valid.length; ++i) {
         if (valid[i].ccdTemp !== null) tempsCcd.push(valid[i].ccdTemp);
      }
      if (tempsCcd.length > 0) {
         console.writeln(
            padRight(tr("rep.statTemp"), 25) +
            padLeft(arrayMedian(tempsCcd).toFixed(2), 12) +
            padLeft(arrayMAD(tempsCcd).toFixed(3), 10) +
            padLeft(arrayMin(tempsCcd).toFixed(2), 10) +
            padLeft(arrayMax(tempsCcd).toFixed(2), 10) +
            padLeft((arrayMax(tempsCcd) - arrayMin(tempsCcd)).toFixed(2), 10)
         );
      }
   }

   // --- Alerts ---
   var flagged = [];
   for (var i = 0; i < allMetrics.length; ++i) {
      if (allMetrics[i].flags && allMetrics[i].flags.length > 0 && allMetrics[i].severity !== "ok")
         flagged.push(allMetrics[i]);
   }

   console.writeln("");
   console.writeln(sep);
   console.writeln(tr("rep.alertsTitle", flagged.length, allMetrics.length));
   console.writeln(sep);

   if (flagged.length === 0) {
      console.writeln("");
      console.writeln(tr("rep.noAnomaly"));
   }
   else {
      // Sort by severity (critical first)
      flagged.sort(function(a, b) {
         var sa = a.severity === "critical" ? 0 : 1;
         var sb = b.severity === "critical" ? 0 : 1;
         if (sa !== sb) return sa - sb;
         var da = a.dateObs || "";
         var db = b.dateObs || "";
         return da < db ? -1 : da > db ? 1 : 0;
      });

      for (var i = 0; i < flagged.length; ++i) {
         var m = flagged[i];
         var symbol = m.severity === "critical" ? "X" : "!";
         console.writeln("");
         if (m.severity === "critical")
            console.warningln(symbol + " " + m.filename);
         else
            console.writeln(symbol + " " + m.filename);
         for (var j = 0; j < m.flags.length; ++j) {
            console.writeln("    -> " + m.flags[j]);
         }
      }
   }

   // --- Recommendations ---
   console.writeln("");
   console.writeln(sep);
   console.writeln(tr("rep.recoTitle"));
   console.writeln(sep);

   var warnings = [];
   var criticals = [];
   for (var i = 0; i < valid.length; ++i) {
      if (valid[i].severity === "warning") warnings.push(valid[i]);
      if (valid[i].severity === "critical") criticals.push(valid[i]);
   }

   if (criticals.length > 0) {
      console.warningln("");
      console.warningln(tr("rep.critList", criticals.length));
      for (var i = 0; i < criticals.length; ++i)
         console.warningln("   - " + criticals[i].filename);
   }

   if (warnings.length > 0) {
      console.writeln("");
      console.writeln(tr("rep.warnList", warnings.length));
      for (var i = 0; i < warnings.length; ++i)
         console.writeln("   - " + warnings[i].filename);
      console.writeln("");
      console.writeln(tr("rep.warnAdvice"));
   }

   if (warnings.length === 0 && criticals.length === 0) {
      console.writeln("");
      console.writeln(tr("rep.clean"));
   }

   var cleanCount = 0;
   for (var i = 0; i < valid.length; ++i) {
      if (valid[i].severity === "ok") cleanCount++;
   }

   console.writeln("");
   console.writeln(tr("rep.stackTitle"));
   console.writeln(tr("rep.stackTotal", valid.length));
   console.writeln(tr("rep.stackClean", cleanCount));
   console.writeln(tr("rep.stackReco"));
   console.writeln(tr("rep.stackNorm"));
   console.writeln(tr("rep.stackOut"));

   console.writeln("");
   console.writeln(sep);
   console.writeln(tr("rep.done", allMetrics.length));
   console.writeln(sep);
}


// ============================================================================
// EXPORT CSV
// ============================================================================

var CSV_SEP = ";";

function csvField(val)
{
   // Text field: empty when absent, quoted when the content contains
   // the separator, quotes or a line break
   if (val === null || val === undefined) return "";
   var s = String(val);
   if (s.indexOf(CSV_SEP) >= 0 || s.indexOf('"') >= 0 || s.indexOf("\n") >= 0)
      s = '"' + s.replace(/"/g, '""') + '"';
   return s;
}

function csvNum(val, decimals)
{
   // Numeric field: empty when absent, decimal point notation
   if (val === null || val === undefined) return "";
   if (decimals === 0) return String(Math.round(val));
   return val.toFixed(decimals);
}

function buildCsv(allMetrics)
{
   // Header names are fixed English regardless of the UI language:
   // machine-readable output stays stable for downstream tooling
   var header = [
      "file", "path", "date_obs", "image_type",
      "gain", "offset", "exptime_s",
      "set_temp_c", "ccd_temp_c", "temp_drift_c",
      "readout_mode", "bayer",
      "width", "height",
      "min_adu", "max_adu", "mean_adu", "median_adu", "stddev_adu",
      "mad_adu", "mean_clip_adu", "median_clip_adu", "stddev_clip_adu",
      "hot_1k", "hot_5k", "hot_10k", "saturated", "zeros",
      "center_median_adu", "corner_delta_adu",
      "status", "flags", "error"
   ];

   var lines = [header.join(CSV_SEP)];

   // Same order as the console report: sorted by observation date
   var sorted = allMetrics.slice().sort(function(a, b) {
      var da = a.dateObs || "";
      var db = b.dateObs || "";
      return da < db ? -1 : da > db ? 1 : 0;
   });

   for (var i = 0; i < sorted.length; ++i) {
      var m = sorted[i];
      var row = [
         csvField(m.filename),
         csvField(m.filepath),
         csvField(m.dateObs),
         csvField(m.imageType),
         csvNum(m.gain, 2),
         csvNum(m.offset, 2),
         csvNum(m.exptime, 2),
         csvNum(m.setTemp, 2),
         csvNum(m.ccdTemp, 2),
         csvNum(m.tempDeviation, 2),
         csvField(m.readoutMode),
         csvField(m.bayerPat),
         csvNum(m.width, 0),
         csvNum(m.height, 0),
         csvNum(m.min, 1),
         csvNum(m.max, 1),
         csvNum(m.mean, 2),
         csvNum(m.median, 1),
         csvNum(m.stdDev, 2),
         csvNum(m.mad, 2),
         csvNum(m.meanClip, 2),
         csvNum(m.medianClip, 1),
         csvNum(m.stdClip, 2),
         csvNum(m.nHot1k, 0),
         csvNum(m.nHot5k, 0),
         csvNum(m.nHot10k, 0),
         csvNum(m.nSaturated, 0),
         csvNum(m.nZero, 0),
         csvNum(m.centreMedian, 1),
         csvNum(m.maxCornerDelta, 2),
         csvField(m.severity),
         csvField(m.flags && m.flags.length > 0 ? m.flags.join(" | ") : ""),
         csvField(m.error)
      ];
      lines.push(row.join(CSV_SEP));
   }

   return lines.join("\n") + "\n";
}

function writeTextFileCompat(path, text)
{
   // File.writeTextFile does not exist in old PI versions
   if (typeof File.writeTextFile === "function") {
      File.writeTextFile(path, text);
      return;
   }
   var f = new File;
   f.createForWriting(path);
   f.outText(text);
   f.close();
}

// Product page of the script on the CaeloWorks catalogue, in the language
// of the interface. French is served from the site root; English is under
// /en. Product identification only: it points at this script's own page,
// never at the catalogue of the other scripts.
function productPageUrl()
{
   return (gLanguage == "fr") ?
      "https://pixinsight-scripts.caelo.works/scripts/dark-frame-analyzer" :
      "https://pixinsight-scripts.caelo.works/en/scripts/dark-frame-analyzer";
}

// Opens a URL in the web browser the user's system is configured to use.
// Only ever called from an explicit click on the byline, and the target is
// shown in its tooltip beforehand. Documented in the script documentation
// (doc/scripts/DarkFrameAnalyzer) and in the README.
function openInBrowser(url)
{
   var platform = String(CoreApplication.platform);
   var p = new ExternalProcess;
   if (/win|mswindows/i.test(platform))
      p.start("cmd", ["/c", "start", "", url]);
   else if (/mac|osx/i.test(platform))
      p.start("/usr/bin/open", [url]);
   else
      p.start("xdg-open", [url]);
   if (p.waitForStarted)
      p.waitForStarted();
}


// ============================================================================
// WBPP EXCLUSION LIST DIALOG
// ============================================================================

class ExclusionDialog extends Dialog
{
   constructor(parentDialog, allMetrics)
   {
      super();

      // Return and Enter belong to the threshold fields and the lists: without
      // this, they press the first push button of the dialog
      this.autoDefaultButton = false;

      var self = this;

      this.parentDialog = parentDialog;
      this.allMetrics = allMetrics;
      this.movedPaths = [];        // files already moved to rejected/
      this.includeWarnings = false;

      this.helpLabel = new Label(this);
      this.helpLabel.text = tr("excl.help");
      this.helpLabel.wordWrapping = true;
      this.helpLabel.useRichText = false;

      this.includeWarningsCheck = new CheckBox(this);
      this.includeWarningsCheck.text = tr("excl.inclWarn");
      this.includeWarningsCheck.checked = false;
      this.includeWarningsCheck.toolTip = tr("excl.inclWarn.tt");
      this.includeWarningsCheck.onCheck = function(checked)
      {
         self.includeWarnings = checked;
         self.refreshList();
      };

      this.listTextBox = new TextBox(this);
      this.listTextBox.readOnly = true;
      this.listTextBox.setMinSize(700, 250);

      this.countLabel = new Label(this);
      this.countLabel.text = "";

      this.exportTxtButton = new PushButton(this);
      this.exportTxtButton.text = tr("excl.exportTxt");
      this.exportTxtButton.icon = this.scaledResource(":/icons/document-text-export.png");
      this.exportTxtButton.toolTip = tr("excl.exportTxt.tt");
      this.exportTxtButton.onClick = function() { self.exportTxt(); };

      this.moveButton = new PushButton(this);
      this.moveButton.text = tr("excl.move");
      this.moveButton.icon = this.scaledResource(":/icons/folder.png");
      this.moveButton.toolTip = tr("excl.move.tt");
      this.moveButton.onClick = function() { self.moveToRejected(); };

      this.closeButton = new PushButton(this);
      this.closeButton.text = tr("btn.close");
      this.closeButton.icon = this.scaledResource(":/icons/close.png");
      this.closeButton.onClick = function() { self.ok(); };

      this.buttonsSizer = new HorizontalSizer();
      this.buttonsSizer.spacing = 8;
      this.buttonsSizer.add(this.exportTxtButton);
      this.buttonsSizer.add(this.moveButton);
      this.buttonsSizer.addStretch();
      this.buttonsSizer.add(this.closeButton);

      this.sizer = new VerticalSizer();
      this.sizer.margin = 8;
      this.sizer.spacing = 8;
      this.sizer.add(this.helpLabel);
      this.sizer.add(this.includeWarningsCheck);
      this.sizer.add(this.listTextBox, 100);
      this.sizer.add(this.countLabel);
      this.sizer.add(this.buttonsSizer);

      this.windowTitle = TITLE + " — " + tr("excl.title");
      this.adjustToContents();

      this.refreshList();
   }

   excludedMetrics()
   {
      // Rejected darks (criticals + read errors) always, warnings on option.
      // Files already moved are no longer listed.
      var list = [];
      for (var i = 0; i < this.allMetrics.length; ++i) {
         var m = this.allMetrics[i];
         if (this.movedPaths.indexOf(m.filepath) >= 0) continue;
         if (m.severity === "critical")
            list.push(m);
         else if (this.includeWarnings && m.severity === "warning")
            list.push(m);
      }
      return list;
   }

   refreshList()
   {
      var list = this.excludedMetrics();
      var paths = [];
      for (var i = 0; i < list.length; ++i)
         paths.push(list[i].filepath);

      this.listTextBox.text = paths.join("\n");
      this.countLabel.text = tr("excl.count", list.length) +
         (this.movedPaths.length > 0 ?
            tr("excl.movedCount", this.movedPaths.length) : "");

      this.exportTxtButton.enabled = list.length > 0;
      this.moveButton.enabled = list.length > 0;
   }

   exportTxt()
   {
      var list = this.excludedMetrics();
      if (list.length === 0) return;

      var sfd = new SaveFileDialog();
      sfd.caption = tr("excl.exportCaption");
      sfd.filters = [[tr("txt.filter"), "*.txt"], [tr("filter.all"), "*"]];
      sfd.overwritePrompt = true;

      var first = list[0].filepath;
      sfd.initialPath = File.extractDrive(first) + File.extractDirectory(first) +
         "/darks_exclusions.txt";

      if (!sfd.execute()) return;

      var path = sfd.fileName;
      if (File.extractExtension(path).length === 0)
         path += ".txt";

      var paths = [];
      for (var i = 0; i < list.length; ++i)
         paths.push(list[i].filepath);

      try {
         writeTextFileCompat(path, paths.join("\n") + "\n");
         console.noteln(tr("excl.exportDoneLog", path));
         (new MessageBox(tr("excl.exportDone", path),
            TITLE, StdIcon.Information, StdButton.Ok)).execute();
      }
      catch (e) {
         (new MessageBox(tr("excl.exportFail", e.message),
            TITLE, StdIcon.Error, StdButton.Ok)).execute();
      }
   }

   moveToRejected()
   {
      var list = this.excludedMetrics();
      if (list.length === 0) return;

      var answer = (new MessageBox(tr("excl.confirmMove", list.length),
         TITLE, StdIcon.Question, StdButton.Yes, StdButton.No)).execute();
      if (answer !== StdButton.Yes)
         return;

      var moved = 0;
      var failed = [];

      for (var i = 0; i < list.length; ++i) {
         var m = list[i];
         try {
            var dir = File.extractDrive(m.filepath) + File.extractDirectory(m.filepath);
            var rejDir = dir + "/rejected";
            if (!File.directoryExists(rejDir))
               File.createDirectory(rejDir);

            var target = rejDir + "/" + m.filename;
            if (File.exists(target))
               throw new Error(tr("excl.exists"));

            File.move(m.filepath, target);
            this.movedPaths.push(m.filepath);
            moved++;
            console.noteln(tr("excl.movedLog", m.filename, target));

            // Remove the file from the main dialog's list
            this.parentDialog.removeFileByPath(m.filepath);
         }
         catch (e) {
            failed.push(m.filename + " : " + e.message);
         }
      }

      this.refreshList();

      var report = tr("excl.moveReport", moved);
      if (failed.length > 0)
         report += tr("excl.moveFailures", failed.length, failed.join("\n"));
      (new MessageBox(report, TITLE,
         failed.length > 0 ? StdIcon.Warning : StdIcon.Information,
         StdButton.Ok)).execute();
   }
}


// ============================================================================
// MAIN DIALOG
// ============================================================================

class DarkAnalyzerDialog extends Dialog
{
   constructor()
   {
      super();

      // Return and Enter belong to the threshold fields and the lists: without
      // this, they press the first push button of the dialog
      this.autoDefaultButton = false;

      var self = this;

      // Working copy of the current parameters: defaults, then the values
      // saved from the previous session
      this.params = {};
      for (var key in DEFAULT_PARAMS)
         this.params[key] = DEFAULT_PARAMS[key];
      loadParamsFromSettings(this.params);

      // Data
      this.filePaths = [];
      this.allMetrics = [];
      this.refs = null;
      this.busy = false;  // analysis in progress (locks the GUI)

      // -----------------------------------------------------------------------
      // Header: emblem + title + CaeloWorks link
      // -----------------------------------------------------------------------
      this.emblem = this.makeEmblem();

      this.titleLabel = new Label(this);
      this.titleLabel.text = TITLE;
      var titleFont = this.titleLabel.font;
      titleFont.bold = true;
      titleFont.pointSize = Math.round(this.font.pointSize * 1.7);
      this.titleLabel.font = titleFont;

      this.bylineLabel = new Label(this);
      this.bylineLabel.useRichText = true;
      this.bylineLabel.text = "by <span style=\"color:#5a8fd0; text-decoration:underline;\">CaeloWorks</span> · v" + VERSION;
      this.bylineLabel.textAlignment = TextAlignment.Left | TextAlignment.VertCenter;
      // toolTip is assigned by applyLanguage(): it carries the URL, which
      // follows the language of the interface
      this.bylineLabel.onMousePress = function()
      {
         openInBrowser(productPageUrl());
      };
      try { this.bylineLabel.cursor = new Cursor(StdCursor.PointingHand); } catch (e) {}

      this.titleColumn = new VerticalSizer();
      this.titleColumn.add(this.titleLabel);
      this.titleColumn.add(this.bylineLabel);

      this.headerSizer = new HorizontalSizer();
      this.headerSizer.spacing = 10;
      if (this.emblem != null)
         this.headerSizer.add(this.emblem);
      this.headerSizer.add(this.titleColumn);
      this.headerSizer.addStretch();

      // -----------------------------------------------------------------------
      // Top row (help text + language selector)
      // -----------------------------------------------------------------------
      this.helpLabel = new Label(this);
      this.helpLabel.useRichText = false;

      this.langLabel = new Label(this);
      this.langLabel.textAlignment = TextAlignment.Right | TextAlignment.VertCenter;

      this.langCombo = new ComboBox(this);
      for (var li = 0; li < LANG_NAMES.length; ++li)
         this.langCombo.addItem(LANG_NAMES[li]);
      this.langCombo.currentItem = Math.max(0, LANG_CODES.indexOf(gLanguage));
      this.langCombo.onItemSelected = function(index)
      {
         gLanguage = LANG_CODES[index];
         saveLanguageSetting();
         // Static texts update immediately; already computed content
         // (table rows, summary) refreshes on the next analysis
         self.applyLanguage();
      };

      this.topSizer = new HorizontalSizer();
      this.topSizer.spacing = 6;
      this.topSizer.add(this.helpLabel);
      this.topSizer.addStretch();
      this.topSizer.add(this.langLabel);
      this.topSizer.add(this.langCombo);

      // -----------------------------------------------------------------------
      // Single TreeBox (files + results)
      // -----------------------------------------------------------------------
      this.fileTreeBox = new TreeBox(this);
      this.fileTreeBox.alternateRowColor = true;
      this.fileTreeBox.headerVisible = true;
      this.fileTreeBox.headerSorting = true;
      this.fileTreeBox.multipleSelection = true;
      // Never show a horizontal scrollbar: the File column is sized to fill the
      // exact remaining width (see fitFileColumn), and any rounding overflow is
      // clipped rather than scrolled. TreeBox has no property for this on the
      // V8 engine, hence the style sheet.
      this.fileTreeBox.styleSheet = "QScrollBar:horizontal { height: 0px; }";
      this.fileTreeBox.sort(1, false);
      // Hidden column COL_PATH holds the full file path: it is the unique
      // row identifier. Sorts (automatic or via headers) reorder the rows,
      // so rows are never accessed by index.
      this.fileTreeBox.numberOfColumns = NUM_COLS + 1;  // +1 for the spacer column
      this.fileTreeBox.setHeaderText(COL_PATH, "");
      this.fileTreeBox.setHeaderText(COL_SPACER, "");   // empty flexible-space column

      this.fileTreeBox.setColumnWidth(0, 50);
      this.fileTreeBox.setColumnWidth(1, 330);
      this.fileTreeBox.setColumnWidth(2, 60);
      this.fileTreeBox.setColumnWidth(3, 70);
      this.fileTreeBox.setColumnWidth(4, 60);
      this.fileTreeBox.setColumnWidth(5, 60);
      this.fileTreeBox.setColumnWidth(6, 50);
      this.fileTreeBox.setColumnWidth(COL_DELTA, 70);
      this.fileTreeBox.setColumnWidth(COL_STATE, 90);
      this.fileTreeBox.setColumnWidth(COL_PATH, 0);
      if (typeof this.fileTreeBox.hideColumn === "function")
         this.fileTreeBox.hideColumn(COL_PATH);
      this.fileTreeBox.setMinSize(800, 300);
      // Keep the File column absorbing the free width on window resize. The
      // handler is duplicated on the dialog because some PixInsight versions do
      // not forward onResize from the TreeBox itself.
      this.fileTreeBox.onResize = function() { self.fitFileColumn(); };
      this.onResize = function() { self.fitFileColumn(); };

      // -----------------------------------------------------------------------
      // File buttons
      // -----------------------------------------------------------------------
      this.addFilesButton = new PushButton(this);
      this.addFilesButton.icon = this.scaledResource(":/icons/add.png");
      this.addFilesButton.onClick = function()
      {
         var ofd = new OpenFileDialog();
         ofd.multipleSelections = true;
         ofd.caption = tr("dlg.selectFiles");
         ofd.filters = [
            [tr("dlg.darkFilter"), "*.fits", "*.fit", "*.fts", "*.xisf"],
            [tr("dlg.fitsFilter"), "*.fits", "*.fit", "*.fts"],
            [tr("dlg.xisfFilter"), "*.xisf"]
         ];
         if (ofd.execute()) {
            for (var i = 0; i < ofd.fileNames.length; ++i)
               self.addFile(ofd.fileNames[i]);
         }
      };

      this.addDirButton = new PushButton(this);
      this.addDirButton.icon = this.scaledResource(":/icons/folder.png");
      this.addDirButton.onClick = function()
      {
         var gdd = new GetDirectoryDialog();
         gdd.caption = tr("dlg.selectDir");
         if (gdd.execute()) {
            var dir = gdd.directory;
            var search = new FileFind();
            var extensions = [".fits", ".fit", ".fts", ".xisf", ".FITS", ".FIT", ".FTS", ".XISF"];
            for (var e = 0; e < extensions.length; ++e) {
               if (search.begin(dir + "/*" + extensions[e])) {
                  do {
                     if (!search.isDirectory)
                        self.addFile(dir + "/" + search.name);
                  } while (search.next());
               }
            }
         }
      };

      this.removeButton = new PushButton(this);
      this.removeButton.icon = this.scaledResource(":/icons/remove.png");
      this.removeButton.onClick = function()
      {
         // Remove the selected rows (walking backwards). The file is found
         // by its path (hidden column), not by row index: after a sort the
         // two no longer match.
         for (var i = self.fileTreeBox.numberOfChildren - 1; i >= 0; --i) {
            var node = self.fileTreeBox.child(i);
            if (node.selected) {
               var path = node.text(COL_PATH);
               for (var j = 0; j < self.filePaths.length; ++j) {
                  if (self.filePaths[j] === path) {
                     self.filePaths.splice(j, 1);
                     break;
                  }
               }
               self.fileTreeBox.remove(i);
            }
         }
         self.renumberRows();
      };

      this.clearButton = new PushButton(this);
      this.clearButton.icon = this.scaledResource(":/icons/delete.png");
      this.clearButton.onClick = function()
      {
         self.filePaths = [];
         self.fileTreeBox.clear();
         self.allMetrics = [];
         self.refs = null;
         self.summaryLabel.text = "";
         self.exportCsvButton.enabled = false;
         self.exclusionsButton.enabled = false;
      };

      this.fileButtonsSizer = new HorizontalSizer();
      this.fileButtonsSizer.spacing = 6;
      this.fileButtonsSizer.add(this.addFilesButton);
      this.fileButtonsSizer.add(this.addDirButton);
      this.fileButtonsSizer.addStretch();
      this.fileButtonsSizer.add(this.removeButton);
      this.fileButtonsSizer.add(this.clearButton);

      // Files group box
      this.filesGroupBox = new GroupBox(this);
      this.filesGroupBox.sizer = new VerticalSizer();
      this.filesGroupBox.sizer.margin = 6;
      this.filesGroupBox.sizer.spacing = 6;
      this.filesGroupBox.sizer.add(this.fileTreeBox);
      this.filesGroupBox.sizer.add(this.fileButtonsSizer);

      // -----------------------------------------------------------------------
      // Analysis parameters — one group per metric
      // -----------------------------------------------------------------------

      // --- Temperature ---
      this.tempDevControl = this.createNumericControl(
         0.1, 2.0, this.params.tempDeviationMax, 2);
      this.tempHint = new Label(this);
      this.tempHint.styleSheet = "QLabel { color: gray; font-style: italic; }";

      this.tempGroup = new GroupBox(this);
      this.tempGroup.sizer = new VerticalSizer();
      this.tempGroup.sizer.margin = 6;
      this.tempGroup.sizer.spacing = 4;
      this.tempGroup.sizer.add(this.tempHint);
      this.tempGroup.sizer.add(this.tempDevControl);

      // --- Median ---
      this.sigmaMedianControl = this.createNumericControl(
         0.5, 5.0, this.params.outlierSigmaMedian, 1);
      this.medDevWarnControl = this.createNumericControl(
         10, 256, this.params.medianAbsDeviationWarn, 0);
      this.medDevCritControl = this.createNumericControl(
         20, 512, this.params.medianAbsDeviationCrit, 0);
      this.medianHint = new Label(this);
      this.medianHint.styleSheet = "QLabel { color: gray; font-style: italic; }";

      this.medianGroup = new GroupBox(this);
      this.medianGroup.sizer = new VerticalSizer();
      this.medianGroup.sizer.margin = 6;
      this.medianGroup.sizer.spacing = 4;
      this.medianGroup.sizer.add(this.medianHint);
      this.medianGroup.sizer.add(this.sigmaMedianControl);
      this.medianGroup.sizer.add(this.medDevWarnControl);
      this.medianGroup.sizer.add(this.medDevCritControl);

      // --- Noise ---
      this.sigmaMadControl = this.createNumericControl(
         0.5, 5.0, this.params.outlierSigmaMad, 1);
      this.madDevWarnControl = this.createNumericControl(
         5, 100, this.params.madAbsDeviationWarn, 0);
      this.bruitHint = new Label(this);
      this.bruitHint.styleSheet = "QLabel { color: gray; font-style: italic; }";

      this.bruitGroup = new GroupBox(this);
      this.bruitGroup.sizer = new VerticalSizer();
      this.bruitGroup.sizer.margin = 6;
      this.bruitGroup.sizer.spacing = 4;
      this.bruitGroup.sizer.add(this.bruitHint);
      this.bruitGroup.sizer.add(this.sigmaMadControl);
      this.bruitGroup.sizer.add(this.madDevWarnControl);

      // --- Hot pixels ---
      this.sigmaHotpxControl = this.createNumericControl(
         0.5, 5.0, this.params.outlierSigmaHotpx, 1);
      this.hotPxThreshControl = this.createNumericControl(
         500, 10000, this.params.hotPixelThresholdADU, 0);
      this.hotpxHint = new Label(this);
      this.hotpxHint.styleSheet = "QLabel { color: gray; font-style: italic; }";

      this.hotpxGroup = new GroupBox(this);
      this.hotpxGroup.sizer = new VerticalSizer();
      this.hotpxGroup.sizer.margin = 6;
      this.hotpxGroup.sizer.spacing = 4;
      this.hotpxGroup.sizer.add(this.hotpxHint);
      this.hotpxGroup.sizer.add(this.sigmaHotpxControl);
      this.hotpxGroup.sizer.add(this.hotPxThreshControl);

      // --- Saturation ---
      this.satPxMaxControl = this.createNumericControl(
         10, 5000, this.params.saturatedPixelsMax, 0);
      this.satHint = new Label(this);
      this.satHint.styleSheet = "QLabel { color: gray; font-style: italic; }";

      this.satGroup = new GroupBox(this);
      this.satGroup.sizer = new VerticalSizer();
      this.satGroup.sizer.margin = 6;
      this.satGroup.sizer.spacing = 4;
      this.satGroup.sizer.add(this.satHint);
      this.satGroup.sizer.add(this.satPxMaxControl);

      // --- Uniformity ---
      this.sigmaUnifControl = this.createNumericControl(
         0.5, 5.0, this.params.outlierSigmaUniformity, 1);
      this.unifDeltaMaxControl = this.createNumericControl(
         20, 1000, this.params.uniformityDeltaMax, 0);
      this.unifHint = new Label(this);
      this.unifHint.styleSheet = "QLabel { color: gray; font-style: italic; }";

      this.unifGroup = new GroupBox(this);
      this.unifGroup.sizer = new VerticalSizer();
      this.unifGroup.sizer.margin = 6;
      this.unifGroup.sizer.spacing = 4;
      this.unifGroup.sizer.add(this.unifHint);
      this.unifGroup.sizer.add(this.sigmaUnifControl);
      this.unifGroup.sizer.add(this.unifDeltaMaxControl);

      // --- Two-column layout ---
      this.paramsCol1 = new VerticalSizer();
      this.paramsCol1.spacing = 6;
      this.paramsCol1.add(this.tempGroup);
      this.paramsCol1.add(this.medianGroup);
      this.paramsCol1.add(this.unifGroup);

      this.paramsCol2 = new VerticalSizer();
      this.paramsCol2.spacing = 6;
      this.paramsCol2.add(this.bruitGroup);
      this.paramsCol2.add(this.hotpxGroup);
      this.paramsCol2.add(this.satGroup);

      this.defaultsButton = new PushButton(this);
      this.defaultsButton.icon = this.scaledResource(":/icons/undo.png");
      this.defaultsButton.onClick = function() { self.resetParamsToDefaults(); };

      this.paramsColumnsSizer = new HorizontalSizer();
      this.paramsColumnsSizer.spacing = 8;
      this.paramsColumnsSizer.add(this.paramsCol1);
      this.paramsColumnsSizer.add(this.paramsCol2);

      this.defaultsSizer = new HorizontalSizer();
      this.defaultsSizer.addStretch();
      this.defaultsSizer.add(this.defaultsButton);

      this.paramsGroupBox = new GroupBox(this);
      this.paramsGroupBox.sizer = new VerticalSizer();
      this.paramsGroupBox.sizer.margin = 6;
      this.paramsGroupBox.sizer.spacing = 6;
      this.paramsGroupBox.sizer.add(this.paramsColumnsSizer);
      this.paramsGroupBox.sizer.add(this.defaultsSizer);

      // -----------------------------------------------------------------------
      // Summary
      // -----------------------------------------------------------------------
      this.summaryLabel = new Label(this);
      this.summaryLabel.text = "";
      this.summaryLabel.useRichText = true;
      this.summaryLabel.textAlignment = TextAlignment.Center;
      this.summaryLabel.styleSheet = "QLabel { font-size: 14pt; }";

      // -----------------------------------------------------------------------
      // Action buttons
      // -----------------------------------------------------------------------
      this.analyzeButton = new PushButton(this);
      this.analyzeButton.icon = this.scaledResource(":/icons/gears.png");
      this.analyzeButton.onClick = function() { self.runAnalysis(); };

      this.exportCsvButton = new PushButton(this);
      this.exportCsvButton.icon = this.scaledResource(":/icons/document-csv.png");
      this.exportCsvButton.enabled = false;  // enabled after an analysis
      this.exportCsvButton.onClick = function() { self.exportCsv(); };

      this.exclusionsButton = new PushButton(this);
      this.exclusionsButton.icon = this.scaledResource(":/icons/window-export.png");
      this.exclusionsButton.enabled = false;  // enabled after an analysis
      this.exclusionsButton.onClick = function() { self.showExclusions(); };

      // Abort button: active only while an analysis is running. It sets a flag
      // that the analysis loop reads at the top of each iteration to break
      // cleanly, keeping the frames already measured.
      this.cancelRunButton = new PushButton(this);
      this.cancelRunButton.icon = this.scaledResource(":/icons/cancel.png");
      this.cancelRunButton.enabled = false;  // only enabled while busy
      this.cancelRunButton.onClick = function() { self.abortRequested = true; };

      this.closeButton = new PushButton(this);
      this.closeButton.icon = this.scaledResource(":/icons/close.png");
      this.closeButton.onClick = function() { self.cancel(); };

      this.actionButtonsSizer = new HorizontalSizer();
      this.actionButtonsSizer.spacing = 8;
      this.actionButtonsSizer.addStretch();
      this.actionButtonsSizer.add(this.analyzeButton);
      this.actionButtonsSizer.add(this.cancelRunButton);
      this.actionButtonsSizer.add(this.exportCsvButton);
      this.actionButtonsSizer.add(this.exclusionsButton);
      this.actionButtonsSizer.add(this.closeButton);
      this.actionButtonsSizer.addStretch();

      // -----------------------------------------------------------------------
      // Main layout
      // -----------------------------------------------------------------------
      this.sizer = new VerticalSizer();
      this.sizer.margin = 8;
      this.sizer.spacing = 8;
      this.sizer.add(this.headerSizer);
      this.sizer.add(this.topSizer);
      this.sizer.add(this.filesGroupBox, 100);  // stretch
      this.sizer.add(this.paramsGroupBox);
      this.sizer.add(this.summaryLabel);
      this.sizer.add(this.actionButtonsSizer);

      // Apply all translatable texts for the current language
      this.applyLanguage();

      this.windowTitle = TITLE;
      this.setMinSize(850, 650);
      this.adjustToContents();
   }

   // -----------------------------------------------------------------------
   // Methods
   // -----------------------------------------------------------------------

   makeEmblem()
   {
      // Script icon painted at the top of the dialog. Looked up next to the
      // script (repo checkout, update-repository install) and in the installed
      // icon directory (#feature-icon location); a bare manual install has
      // neither and the header simply shows no emblem.
      var here = File.extractDrive(#__FILE__) + File.extractDirectory(#__FILE__);
      // Four levels up from src/scripts/CaeloWorks/DarkFrameAnalyzer/ is the
      // PixInsight installation root
      var candidates = [
         here + "/DarkFrameAnalyzer.svg",
         here + "/../../../../rsc/icons/script/DarkFrameAnalyzer/DarkFrameAnalyzer.svg"
      ];
      // Emblem size in physical pixels, so the icon follows the UI scaling
      // of high-density displays like every other control
      var px = (typeof this.logicalPixelsToPhysical == "function") ?
         this.logicalPixelsToPhysical(44) : 44;
      var bmp = null;
      for (var i = 0; i < candidates.length && bmp == null; ++i) {
         try {
            if (File.exists(candidates[i])) {
               var b = new Bitmap(candidates[i]);
               bmp = (typeof b.scaledTo == "function") ? b.scaledTo(px, px) : b;
            }
         }
         catch (e) { bmp = null; }
      }
      if (bmp == null)
         return null;
      var ctrl = new Control(this);
      ctrl.setScaledFixedSize(44, 44);
      ctrl.onPaint = function()
      {
         var g = new Graphics(ctrl);
         try { g.drawBitmap(0, 0, bmp); } catch (e) {}
         g.end();
      };
      return ctrl;
   }

   createNumericControl(minVal, maxVal, defaultVal, precision)
   {
      // Labels are assigned by applyLanguage()
      var nc = new NumericControl(this);
      nc.label.minWidth = 200;
      nc.setRange(minVal, maxVal);
      nc.setPrecision(precision);
      nc.setValue(defaultVal);
      return nc;
   }

   applyLanguage()
   {
      // Assign every static translatable text for the current language.
      // Called once at construction and again on each language switch.
      this.helpLabel.text = tr("help");
      this.langLabel.text = tr("lang.label");
      this.bylineLabel.toolTip = productPageUrl() + " — v" + VERSION;

      this.fileTreeBox.setHeaderText(0, tr("col.num"));
      this.fileTreeBox.setHeaderText(1, tr("col.file"));
      this.fileTreeBox.setHeaderText(2, tr("col.temp"));
      this.fileTreeBox.setHeaderText(3, tr("col.median"));
      this.fileTreeBox.setHeaderText(4, tr("col.noise"));
      this.fileTreeBox.setHeaderText(5, tr("col.hotpx"));
      this.fileTreeBox.setHeaderText(6, tr("col.sat"));
      this.fileTreeBox.setHeaderText(COL_DELTA, tr("col.unif"));
      this.fileTreeBox.setHeaderText(COL_STATE, tr("col.state"));

      this.filesGroupBox.title = tr("files.group");
      this.addFilesButton.text = tr("btn.addFiles");
      this.addFilesButton.toolTip = tr("btn.addFiles.tt");
      this.addDirButton.text = tr("btn.addDir");
      this.addDirButton.toolTip = tr("btn.addDir.tt");
      this.removeButton.text = tr("btn.remove");
      this.removeButton.toolTip = tr("btn.remove.tt");
      this.clearButton.text = tr("btn.clear");
      this.clearButton.toolTip = tr("btn.clear.tt");

      this.paramsGroupBox.title = tr("params.group");
      this.tempGroup.title = tr("temp.group");
      this.tempHint.text = tr("temp.hint");
      this.tempDevControl.label.text = tr("temp.max");
      this.medianGroup.title = tr("median.group");
      this.medianHint.text = tr("median.hint");
      this.sigmaMedianControl.label.text = tr("lbl.sigma");
      this.medDevWarnControl.label.text = tr("lbl.warnAdu");
      this.medDevCritControl.label.text = tr("lbl.critAdu");
      this.bruitGroup.title = tr("noise.group");
      this.bruitHint.text = tr("noise.hint");
      this.sigmaMadControl.label.text = tr("lbl.sigma");
      this.madDevWarnControl.label.text = tr("lbl.warnAdu");
      this.hotpxGroup.title = tr("hotpx.group");
      this.hotpxHint.text = tr("hotpx.hint");
      this.sigmaHotpxControl.label.text = tr("lbl.sigma");
      this.hotPxThreshControl.label.text = tr("hotpx.threshold");
      this.satGroup.title = tr("sat.group");
      this.satHint.text = tr("sat.hint");
      this.satPxMaxControl.label.text = tr("sat.max");
      this.unifGroup.title = tr("unif.group");
      this.unifHint.text = tr("unif.hint");
      this.sigmaUnifControl.label.text = tr("lbl.sigma");
      this.unifDeltaMaxControl.label.text = tr("unif.deltaMax");

      this.analyzeButton.text = tr("btn.analyze");
      this.analyzeButton.toolTip = tr("btn.analyze.tt");
      this.exportCsvButton.text = tr("btn.exportCsv");
      this.exportCsvButton.toolTip = tr("btn.exportCsv.tt");
      this.exclusionsButton.text = tr("btn.exclusions");
      this.exclusionsButton.toolTip = tr("btn.exclusions.tt");
      this.cancelRunButton.text = tr("btn.cancelRun");
      this.cancelRunButton.toolTip = tr("btn.cancelRun.tt");
      this.closeButton.text = tr("btn.close");
      this.defaultsButton.text = tr("btn.defaults");
      this.defaultsButton.toolTip = tr("btn.defaults.tt");
   }

   applyParamsToGUI()
   {
      this.sigmaMedianControl.setValue(this.params.outlierSigmaMedian);
      this.sigmaMadControl.setValue(this.params.outlierSigmaMad);
      this.sigmaHotpxControl.setValue(this.params.outlierSigmaHotpx);
      this.sigmaUnifControl.setValue(this.params.outlierSigmaUniformity);
      this.tempDevControl.setValue(this.params.tempDeviationMax);
      this.hotPxThreshControl.setValue(this.params.hotPixelThresholdADU);
      this.satPxMaxControl.setValue(this.params.saturatedPixelsMax);
      this.medDevWarnControl.setValue(this.params.medianAbsDeviationWarn);
      this.medDevCritControl.setValue(this.params.medianAbsDeviationCrit);
      this.madDevWarnControl.setValue(this.params.madAbsDeviationWarn);
      this.unifDeltaMaxControl.setValue(this.params.uniformityDeltaMax);
   }

   resetParamsToDefaults()
   {
      for (var key in DEFAULT_PARAMS)
         this.params[key] = DEFAULT_PARAMS[key];
      this.applyParamsToGUI();
      saveParamsToSettings(this.params);
   }

   addFile(filePath)
   {
      // Skip duplicates
      for (var i = 0; i < this.filePaths.length; ++i) {
         if (this.filePaths[i] === filePath) return;
      }

      this.filePaths.push(filePath);

      var node = new TreeBoxNode(this.fileTreeBox);
      var num = this.filePaths.length;
      var fname = File.extractName(filePath) + File.extractExtension(filePath);

      node.setText(0, padLeft(String(num), 4));
      node.setAlignment(0, TextAlignment.Left);
      node.setText(1, fname);
      node.setText(COL_PATH, filePath);  // unique row identifier
      // Columns 2-COL_DELTA stay empty until the analysis
      this.fileTreeBox.adjustColumnWidthToContents(0);
      this.fitFileColumn();
   }

   removeFileByPath(filePath)
   {
      for (var j = 0; j < this.filePaths.length; ++j) {
         if (this.filePaths[j] === filePath) {
            this.filePaths.splice(j, 1);
            break;
         }
      }
      for (var i = 0; i < this.fileTreeBox.numberOfChildren; ++i) {
         if (this.fileTreeBox.child(i).text(COL_PATH) === filePath) {
            this.fileTreeBox.remove(i);
            break;
         }
      }
      this.renumberRows();
   }

   findNodeByPath(filePath)
   {
      for (var i = 0; i < this.fileTreeBox.numberOfChildren; ++i) {
         var node = this.fileTreeBox.child(i);
         if (node.text(COL_PATH) === filePath)
            return node;
      }
      return null;
   }

   fitColumns()
   {
      // Fit every data column to its content, then let the File column
      // absorb whatever width remains (no horizontal scrollbar).
      for (var c = 0; c < NUM_COLS; ++c) {
         if (c !== 1 && c !== COL_PATH)
            this.fileTreeBox.adjustColumnWidthToContents(c);
      }
      this.fitFileColumn();
   }

   fitFileColumn()
   {
      // Reserve for the vertical scrollbar: the trailing spacer column is sized
      // to this width so the scrollbar overlaps the (empty) spacer instead of the
      // Status column, and the spacer — being the last section — absorbs any
      // stretch so the real columns keep their widths.
      var reserve = (typeof this.logicalPixelsToPhysical === "function") ?
         this.logicalPixelsToPhysical(20) : 20;
      var others = 0;
      for (var c = 0; c < NUM_COLS; ++c) {   // real columns only, minus the File column
         if (c !== 1)
            others += this.fileTreeBox.columnWidth(c);
      }
      // The File column takes everything else, so it grows with the window while
      // Status stays fixed.
      var available = this.fileTreeBox.width - others - reserve;
      if (available < 150) available = 150;
      this.fileTreeBox.setColumnWidth(1, available);
      this.fileTreeBox.setColumnWidth(COL_SPACER, reserve);
   }

   renumberRows()
   {
      // Right-aligned numbers so the text sort of the # column matches
      // numeric order ("   2" before "  10")
      for (var i = 0; i < this.fileTreeBox.numberOfChildren; ++i) {
         this.fileTreeBox.child(i).setText(0, padLeft(String(i + 1), 4));
      }
      // Fixed widths get elided ("...") on scaled displays: fit to content
      this.fileTreeBox.adjustColumnWidthToContents(0);
      this.fitFileColumn();
   }

   setBusy(busy)
   {
      // processEvents() keeps the GUI responsive during the analysis: lock
      // every control to prevent a second run or a change of the file list
      // in the middle of a run.
      this.busy = busy;
      var enabled = !busy;
      this.analyzeButton.enabled = enabled;
      this.exportCsvButton.enabled = enabled && this.allMetrics.length > 0;
      this.exclusionsButton.enabled = enabled && this.allMetrics.length > 0;
      // Inverse of the others: only cancellable while a run is in progress
      this.cancelRunButton.enabled = busy;
      this.closeButton.enabled = enabled;
      this.addFilesButton.enabled = enabled;
      this.addDirButton.enabled = enabled;
      this.removeButton.enabled = enabled;
      this.clearButton.enabled = enabled;
      this.fileTreeBox.enabled = enabled;
      this.paramsGroupBox.enabled = enabled;
   }

   readParamsFromGUI()
   {
      this.params.outlierSigmaMedian = this.sigmaMedianControl.value;
      this.params.outlierSigmaMad = this.sigmaMadControl.value;
      this.params.outlierSigmaHotpx = this.sigmaHotpxControl.value;
      this.params.outlierSigmaUniformity = this.sigmaUnifControl.value;
      this.params.uniformityDeltaMax = this.unifDeltaMaxControl.value;
      this.params.tempDeviationMax = this.tempDevControl.value;
      this.params.hotPixelThresholdADU = this.hotPxThreshControl.value;
      this.params.saturatedPixelsMax = this.satPxMaxControl.value;
      this.params.medianAbsDeviationWarn = this.medDevWarnControl.value;
      this.params.medianAbsDeviationCrit = this.medDevCritControl.value;
      this.params.madAbsDeviationWarn = this.madDevWarnControl.value;
   }

   updateRowMetrics(m)
   {
      var node = this.findNodeByPath(m.filepath);
      if (!node) return;

      if (m.error !== null) {
         node.setText(2, tr("state.err"));
         node.setText(COL_STATE, tr("state.error"));
         node.setIcon(COL_STATE, new Bitmap(this.scaledResource(":/bullets/bullet-ball-glass-red.png")));
         node.setToolTip(COL_STATE, tr("tt.error", m.error));
         for (var c = 0; c < COL_PATH; ++c)
            node.setBackgroundColor(c, 0xFFFF6666);
         return;
      }

      // The TreeBox sorts columns as text, so numeric values are left-padded to a
      // fixed width: this makes the lexicographic order match the numeric order
      // (e.g. "  9" sorts before "100"). Only non-negative columns can be fixed
      // this way — the signed columns (temperature, corner Δ) cannot, because no
      // readable text form of a signed decimal sorts lexicographically, so they
      // are left unpadded and keep the text-sort limitation.
      node.setText(2, m.ccdTemp !== null ? m.ccdTemp.toFixed(2) : "N/A");
      node.setText(3, padLeft(m.median.toFixed(1), 8));
      node.setText(4, padLeft(m.mad.toFixed(1), 8));
      node.setText(5, padLeft(String(m.nHot5k), 7));
      node.setText(6, padLeft(String(m.nSaturated), 7));
      node.setText(COL_DELTA, m.maxCornerDelta !== null ? m.maxCornerDelta.toFixed(1) : "N/A");
      node.setText(COL_STATE, "...");
   }

   updateRowSeverity(m)
   {
      var node = this.findNodeByPath(m.filepath);
      if (!node) return;

      var color;
      var iconPath;
      var sortKey;
      if (m.severity === "ok") {
         color = 0xFF90EE90;  // light green
         iconPath = ":/bullets/bullet-ball-glass-green.png";
         sortKey = tr("state.valid");
      }
      else if (m.severity === "warning") {
         color = 0xFFFFFF66;  // yellow
         iconPath = ":/bullets/bullet-ball-glass-yellow.png";
         sortKey = tr("state.warning");
      }
      else {
         color = 0xFFFF6666;  // red
         iconPath = ":/bullets/bullet-ball-glass-red.png";
         sortKey = tr("state.rejected");
      }

      for (var c = 0; c < COL_PATH; ++c)
         node.setBackgroundColor(c, color);

      // Colored icon + sort key in the status column. In both languages the
      // status words keep the same alphabetical order (Alert/Alerte < Error/
      // Erreur < Rejected/Rejet < Valid/Valide), so the severity sort of
      // the status column behaves identically.
      node.setText(COL_STATE, sortKey);
      node.setIcon(COL_STATE, new Bitmap(this.scaledResource(iconPath)));
      var tooltip = "";
      if (m.flags && m.flags.length > 0) {
         tooltip = m.flags.join("\n");
      }
      else {
         tooltip = tr("tt.noAnomaly");
      }
      node.setToolTip(COL_STATE, tooltip);
   }

   runAnalysis()
   {
      if (this.busy) return;

      if (this.filePaths.length === 0) {
         (new MessageBox(tr("msg.noFiles"),
            TITLE, StdIcon.Warning, StdButton.Ok)).execute();
         return;
      }

      this.setBusy(true);
      try {
         this.doAnalysis();
      }
      finally {
         this.setBusy(false);  // always unlock, even if the analysis failed
      }
   }

   doAnalysis()
   {
      // Read the parameters from the GUI and remember them for next sessions
      this.readParamsFromGUI();
      saveParamsToSettings(this.params);

      // Reset the results and the run-abort flag (set by the Cancel button)
      this.abortRequested = false;
      this.allMetrics = [];
      this.refs = null;

      // Reset the result columns
      for (var i = 0; i < this.fileTreeBox.numberOfChildren; ++i) {
         var node = this.fileTreeBox.child(i);
         for (var c = 2; c < COL_PATH; ++c)
            node.setText(c, "");
         for (var c = 0; c < COL_PATH; ++c)
            node.setBackgroundColor(c, 0x00000000);
      }

      console.show();
      console.writeln("");
      console.writeln(tr("run.start", this.filePaths.length));
      console.flush();

      var startTime = Date.now();

      // Phase 1: per-frame analysis (progressive TreeBox update)
      for (var i = 0; i < this.filePaths.length; ++i) {
         // Honor a Cancel click: break cleanly, keeping the frames already
         // measured (the flag is flipped by processEvents() below)
         if (this.abortRequested)
            break;
         console.write("<end>\r" + tr("run.progress", i + 1, this.filePaths.length) +
            File.extractName(this.filePaths[i]) + File.extractExtension(this.filePaths[i]));
         console.flush();

         var metrics = analyzeSingleDark(this.filePaths[i], this.params);
         this.allMetrics.push(metrics);

         // Immediate row update in the TreeBox
         this.updateRowMetrics(metrics);
         CoreApplication.processEvents();  // keep the UI responsive
      }

      console.writeln("");  // new line after the progress indicator
      if (this.abortRequested)
         console.warningln(tr("run.aborted", this.allMetrics.length, this.filePaths.length));
      var elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.writeln(tr("run.elapsed", elapsed));

      // Phase 2: outlier detection over the whole series
      var result = detectOutliers(this.allMetrics, this.params);
      this.allMetrics = result.metrics;
      this.refs = result.refs;

      // Phase 3: severity color update
      var nOk = 0, nWarn = 0, nCrit = 0;
      for (var i = 0; i < this.allMetrics.length; ++i) {
         this.updateRowSeverity(this.allMetrics[i]);
         if (this.allMetrics[i].severity === "ok") nOk++;
         else if (this.allMetrics[i].severity === "warning") nWarn++;
         else nCrit++;
      }

      // Colored summary
      this.summaryLabel.text =
         "<b><span style='color: #228B22;'>" + nOk + " " + tr("sum.valid") + "</span></b>" +
         " / " +
         "<b><span style='color: #CC8800;'>" + nWarn + " " + tr("sum.warn") + "</span></b>" +
         " / " +
         "<b><span style='color: #CC0000;'>" + nCrit + " " + tr("sum.crit") + "</span></b>";

      // Below 3 readable darks the statistical detection did not run (refs null):
      // surface an explicit banner so the counts above are not mistaken for a
      // full analysis.
      if (this.refs === null) {
         this.summaryLabel.text +=
            "<br/><span style='color: #CC8800;'>" + tr("sum.fewFrames") + "</span>";
      }

      // Sort by severity (criticals on top)
      this.fileTreeBox.sort(COL_STATE, true);
      this.renumberRows();
      this.fitColumns();

      // Full console report
      generateConsoleReport(this.allMetrics, this.refs, this.params);

      // Export buttons are re-enabled by setBusy(false) at the end of the run
      CoreApplication.processEvents();
   }

   exportCsv()
   {
      if (this.allMetrics.length === 0) return;

      var sfd = new SaveFileDialog();
      sfd.caption = tr("csv.caption");
      sfd.filters = [[tr("csv.filter"), "*.csv"], [tr("filter.all"), "*"]];
      sfd.overwritePrompt = true;

      // Default to the directory of the first analyzed dark
      var first = this.allMetrics[0].filepath;
      sfd.initialPath = File.extractDrive(first) + File.extractDirectory(first) +
         "/darks_analysis.csv";

      if (!sfd.execute()) return;

      var path = sfd.fileName;
      if (File.extractExtension(path).length === 0)
         path += ".csv";

      try {
         writeTextFileCompat(path, buildCsv(this.allMetrics));
         console.noteln(tr("csv.doneLog", path));
         (new MessageBox(tr("csv.done", path),
            TITLE, StdIcon.Information, StdButton.Ok)).execute();
      }
      catch (e) {
         (new MessageBox(tr("csv.fail", e.message),
            TITLE, StdIcon.Error, StdButton.Ok)).execute();
      }
   }

   showExclusions()
   {
      if (this.allMetrics.length === 0) return;

      var flagged = 0;
      for (var i = 0; i < this.allMetrics.length; ++i) {
         if (this.allMetrics[i].severity !== "ok") flagged++;
      }
      if (flagged === 0) {
         (new MessageBox(tr("excl.none"),
            TITLE, StdIcon.Information, StdButton.Ok)).execute();
         return;
      }

      var dialog = new ExclusionDialog(this, this.allMetrics);
      dialog.execute();
   }
}


// ============================================================================
// ENTRY POINT
// ============================================================================

function main()
{
   loadLanguageSetting();
   var dialog = new DarkAnalyzerDialog();
   dialog.execute();
}

main();
