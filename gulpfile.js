import path from "path";
import gulp from "gulp";
import htmlmin from "gulp-htmlmin";
import jsonminify from "gulp-jsonminify";
import svgo from "gulp-svgo";
import changed, {compareContents} from "gulp-changed";
import autoprefixer from "gulp-autoprefixer";
import FileIndex from "@zidargs/buildtools/FileIndex.js";
import LanguageManager from "@zidargs/buildtools/LanguageManager.js";
import ImportAnalyzer from "@zidargs/buildtools/ImportAnalyzer.js";
import {mergeStream} from "@zidargs/buildtools/util/MergeStream.js";
import {packScript} from "@zidargs/buildtools/PackScript.js";
import SourceImport from "@zidargs/buildtools/SourceImport.js";
import InjectImportMap from "@zidargs/buildtools/InjectImportMap.js";
import DependencyHandler from "@zidargs/buildtools/DependencyHandler.js";
import "@emcjs/fe/_build_tools/RegisterImportHandlers.js";
import DEPENDENCIES from "./build_dependencies.json" with {type: "json"}

const __dirname = path.resolve();

const NODE_FOLDER = path.resolve(__dirname, "node_modules");

const SRC_PATH = path.resolve(__dirname, "src");
const LOGIC_PATH = path.resolve(__dirname, "logic");
const DEV_PATH = path.resolve(__dirname, "dev");
const PRD_PATH = path.resolve(__dirname, "prod");

const SCRIPT_PATHS = [
    "script",
    "detached",
    "remote",
    "config"
];

/* configuration */
const DELETE_UNUSED_fileGlobs = process.argv.indexOf("-nodelete") < 0;
const NOCOMPRESS = process.argv.indexOf("-nocompress") >= 0;
const REBUILD = process.argv.indexOf("-rebuild") >= 0;
const REBUILDJS = process.argv.indexOf("-rebuildjs") >= 0;

console.log({
    DELETE_UNUSED_fileGlobs,
    NOCOMPRESS,
    REBUILDJS,
    REBUILD
});

function handleScripts(res, src, dest, distRoot) {
    res = res.pipe(FileIndex.register(src, dest));
    res = res.pipe(ImportAnalyzer.register(src, dest, __dirname, distRoot));
    res = res.pipe(SourceImport.compiler(dest, distRoot));
    if (!REBUILDJS && !REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    return res;
}

function handleWorker(res, src, dest) {
    res = res.pipe(ImportAnalyzer.register(src, dest, __dirname));
    res = res.pipe(packScript());
    res = res.pipe(FileIndex.addThrough(src, dest, true));
    if (!REBUILDJS && !REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    return res;
}

function handleStyles(res, src, dest) {
    res = res.pipe(FileIndex.register(src, dest));
    if (!REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    res = res.pipe(autoprefixer());
    return res;
}

function handleFonts(res, src, dest) {
    res = res.pipe(FileIndex.register(src, dest));
    if (!REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    return res;
}

function handleImages(res, src, dest) {
    res = res.pipe(FileIndex.register(src, dest));
    if (!REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    res = res.pipe(svgo());
    return res;
}

function handleJSON(res, src, dest) {
    res = res.pipe(FileIndex.register(src, dest));
    if (!REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    if (!NOCOMPRESS) {
        res = res.pipe(jsonminify());
    }
    return res;
}

/* PREPARE */
function prepareDependencyPathRewrites(dest = DEV_PATH, done = () => {}) {
    DependencyHandler.handleCategory(DEPENDENCIES, "js", (entry, dependencyName) => {
        DependencyHandler.handleCategoryEntry(entry, (entry) => {
            const SRC = path.resolve(NODE_FOLDER, entry.src);
            const DST = `${dest}/${entry.dest}`;
            ImportAnalyzer.setPathRewriteRule(SRC, DST);
            if (dependencyName)  {
                InjectImportMap.setImport(`${dependencyName}/`, `/${entry.dest}/`);
            }
        });
    });
    done();
}

/* DEPENDENCIES START */
function copyDependencyScripts(dest = DEV_PATH) {
    return DependencyHandler.copyScripts(NODE_FOLDER, dest, DEPENDENCIES, (res, sourceDir, targetDir) => handleScripts(res, sourceDir, targetDir, dest));
}

function copyDependencyCSS(dest = DEV_PATH) {
    return DependencyHandler.copyStyles(NODE_FOLDER, dest, DEPENDENCIES, (res, sourceDir, targetDir) => handleStyles(res, sourceDir, targetDir));
}

function copyDependencyFonts(dest = DEV_PATH) {
    return DependencyHandler.copyFonts(NODE_FOLDER, dest, DEPENDENCIES, (res, sourceDir, targetDir) => handleFonts(res, sourceDir, targetDir));
}

function copyDependencyImages(dest = DEV_PATH) {
    return DependencyHandler.copyImages(NODE_FOLDER, dest, DEPENDENCIES, (res, sourceDir, targetDir) => handleImages(res, sourceDir, targetDir));
}

function buildDependencyWorker(dest = DEV_PATH) {
    const result = DependencyHandler.handleCategory(DEPENDENCIES, "js", (entry) => {
        const fileGlobs = [
            "**/*.w.js"
        ];
        return DependencyHandler.copyDependencies(NODE_FOLDER, dest, fileGlobs, entry, (res, sourceDir, targetDir) => handleWorker(res, sourceDir, targetDir));
    });
    return mergeStream(...result);
}
/* DEPENDENCIES END */

function copyScripts(src = SRC_PATH, dest = DEV_PATH) {
    const result = [];
    for (const scriptPath of SCRIPT_PATHS) {
        const fileGlobs = [
            `${src}/${scriptPath}/**/*.js`
        ];
        const SRC = `${src}/${scriptPath}`;
        const DST = `${dest}/${scriptPath}`;
        let res = gulp.src(fileGlobs);
        res = handleScripts(res, SRC, DST, dest);
        res = res.pipe(gulp.dest(DST));
        result.push(res);
    }
    return mergeStream(...result);
}

function copyInitializer(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/sw.js`,
        `${src}/index.js`
    ];
    const SRC = src;
    const DST = dest;
    let res = gulp.src(fileGlobs);
    res = handleScripts(res, SRC, DST, dest);
    res = res.pipe(gulp.dest(DST));
    return res;
}

function copyHTML(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/**/*.html`,
        `!${src}/**/*.js.html`
    ];
    let res = gulp.src(fileGlobs);
    res = res.pipe(FileIndex.register(src, dest));
    res = res.pipe(InjectImportMap.inject());
    if (!REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    res = res.pipe(htmlmin({collapseWhitespace: true}));
    res = res.pipe(gulp.dest(dest));
    return res;
}

function copyJSON(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/**/*.json`,
        `!${src}/script/**/*.json`
    ];
    let res = gulp.src(fileGlobs);
    res = handleJSON(res, src, dest);
    res = res.pipe(gulp.dest(dest));
    return res;
}

function copyLogic(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${LOGIC_PATH}/**/*.min.json`
    ];
    const DST = `${dest}/logic`;
    let res = gulp.src(fileGlobs);
    res = res.pipe(FileIndex.register(src, DST));
    if (!REBUILD) {
        res = res.pipe(changed(DST, {hasChanged: compareContents}));
    }
    res = res.pipe(gulp.dest(DST));
    return res;
}

function copyI18N(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/i18n/*.lang`
    ];
    let res = gulp.src(fileGlobs);
    res = res.pipe(FileIndex.register(`${src}/i18n`, `${dest}/i18n`));
    res = res.pipe(LanguageManager.register(`${src}/i18n`, `${dest}/i18n`));
    if (!REBUILD) {
        res = res.pipe(changed(`${dest}/i18n`, {hasChanged: compareContents}));
    }
    res = res.pipe(gulp.dest(`${dest}/i18n`));
    return res;
}

function copyI18NFragments(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/i18n/fragments/**/*.js`,
        `${src}/i18n/fragments/**/*.json`,
        `${src}/i18n/fragments/**/*.lang`
    ];
    let res = gulp.src(fileGlobs);
    res = res.pipe(FileIndex.register(`${src}/i18n/fragments`, `${dest}/i18n/fragments`));
    if (!REBUILD) {
        res = res.pipe(changed(`${dest}/i18n/fragments`, {hasChanged: compareContents}));
    }
    res = res.pipe(gulp.dest(`${dest}/i18n/fragments`));
    return res;
}

function copyImg(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/images/**/*.svg`,
        `${src}/images/**/*.png`,
        `${src}/images/**/*.webp`
    ];
    let res = gulp.src(fileGlobs);
    res = res.pipe(FileIndex.register(`${src}/images`, `${dest}/images`));
    if (!REBUILD) {
        res = res.pipe(changed(`${dest}/images`, {hasChanged: compareContents}));
    }
    res = res.pipe(svgo());
    res = res.pipe(gulp.dest(`${dest}/images`));
    return res;
}

function copyChangelog(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/CHANGELOG.MD`
    ];
    let res = gulp.src(fileGlobs);
    res = res.pipe(FileIndex.register(src, dest));
    if (!REBUILD) {
        res = res.pipe(changed(dest, {hasChanged: compareContents}));
    }
    res = res.pipe(gulp.dest(dest));
    return res;
}

function copyCSS(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/**/*.css`,
        `!${src}/**/*.js.css`
    ];
    let res = gulp.src(fileGlobs);
    res = handleStyles(res, `${src}`, `${dest}`);
    res = res.pipe(gulp.dest(`${dest}`));
    return res;
}

function copyFonts(src = SRC_PATH, dest = DEV_PATH) {
    const fileGlobs = [
        `${src}/fonts/**/*.ttf`,
        `${src}/fonts/**/*.eot`,
        `${src}/fonts/**/*.otf`,
        `${src}/fonts/**/*.woff`,
        `${src}/fonts/**/*.woff2`,
        `${src}/fonts/**/*.svg`
    ];
    let res = gulp.src(fileGlobs);
    res = res.pipe(FileIndex.register(`${src}/fonts`, `${dest}/fonts`));
    if (!REBUILD) {
        res = res.pipe(changed(`${dest}/fonts`, {hasChanged: compareContents}));
    }
    res = res.pipe(gulp.dest(`${dest}/fonts`));
    return res;
}

function finish(dest, done = () => {}) {
    ImportAnalyzer.printUnresolvedImports();
    FileIndex.add(LanguageManager.finish(`${dest}/i18n`));
    FileIndex.add(path.resolve(dest, "_libs/emcjs/fe/polyfills/**/*.js"), true);
    FileIndex.add(path.resolve(dest, "./**/StateConverter*.js"), true);
    FileIndex.add(path.resolve(dest, "./**/i18n/fragments/**/*.js"), true);
    const config = {
        usedImports: ImportAnalyzer.getUsedImports(
            path.resolve(dest, "script/app.js"),
            path.resolve(dest, "sw.js"),
            path.resolve(dest, "index.js"),
            path.resolve(dest, "script/StateRecovery.js"),
            path.resolve(dest, "detached/index.js"),
            path.resolve(dest, "remote/itemview/index.js"),
            path.resolve(dest, "_libs/emcjs/fe/util/template/HTMLTemplate.js"),
            path.resolve(dest, "_libs/emcjs/fe/util/template/CSSTemplate.js")
        ),
        deleteUnused: DELETE_UNUSED_fileGlobs
    };
    ImportAnalyzer.writeImportFile();
    ImportAnalyzer.writeUnresolvedImports();
    FileIndex.finish(dest, undefined, config);
    done();
}

export const build = gulp.series(
    prepareDependencyPathRewrites.bind(this, DEV_PATH),
    gulp.parallel(
        // dependencies
        copyDependencyCSS.bind(this, PRD_PATH),
        copyDependencyFonts.bind(this, PRD_PATH),
        copyDependencyImages.bind(this, PRD_PATH),
        copyDependencyScripts.bind(this, PRD_PATH),
        buildDependencyWorker.bind(this, PRD_PATH),
        // application
        copyHTML.bind(this, SRC_PATH, PRD_PATH),
        copyJSON.bind(this, SRC_PATH, PRD_PATH),
        copyLogic.bind(this, SRC_PATH, PRD_PATH),
        copyI18N.bind(this, SRC_PATH, PRD_PATH),
        copyI18NFragments.bind(this, SRC_PATH, PRD_PATH),
        copyImg.bind(this, SRC_PATH, PRD_PATH),
        copyCSS.bind(this, SRC_PATH, PRD_PATH),
        copyFonts.bind(this, SRC_PATH, PRD_PATH),
        copyScripts.bind(this, SRC_PATH, PRD_PATH),
        copyInitializer.bind(this, SRC_PATH, PRD_PATH),
        copyChangelog.bind(this, SRC_PATH, PRD_PATH)
    ),
    finish.bind(this, PRD_PATH)
);

export const buildDev = gulp.series(
    prepareDependencyPathRewrites.bind(this, DEV_PATH),
    gulp.parallel(
        // dependencies
        copyDependencyCSS.bind(this, DEV_PATH),
        copyDependencyFonts.bind(this, DEV_PATH),
        copyDependencyImages.bind(this, DEV_PATH),
        copyDependencyScripts.bind(this, DEV_PATH),
        buildDependencyWorker.bind(this, DEV_PATH),
        // application
        copyHTML.bind(this, SRC_PATH, DEV_PATH),
        copyJSON.bind(this, SRC_PATH, DEV_PATH),
        copyLogic.bind(this, SRC_PATH, DEV_PATH),
        copyI18N.bind(this, SRC_PATH, DEV_PATH),
        copyI18NFragments.bind(this, SRC_PATH, DEV_PATH),
        copyImg.bind(this, SRC_PATH, DEV_PATH),
        copyCSS.bind(this, SRC_PATH, DEV_PATH),
        copyFonts.bind(this, SRC_PATH, DEV_PATH),
        copyScripts.bind(this, SRC_PATH, DEV_PATH),
        copyInitializer.bind(this, SRC_PATH, DEV_PATH),
        copyChangelog.bind(this, SRC_PATH, DEV_PATH)
    ),
    finish.bind(this, DEV_PATH)
);

export const watch = function() {
    buildDev();
    return gulp.watch(SRC_PATH, buildDev);
};
