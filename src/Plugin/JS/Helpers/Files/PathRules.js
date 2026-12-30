// PathRules.js - Expand configured paths and normalize local file URI targets.
// Rules: Works on text only and never reads the file system or environment; the caller supplies folders and mount text.
.pragma library
.import "../../Contracts/Values/ResourceType.js" as ResourceType

// The text that separates a URI scheme from the rest of the URI.

var URI_SCHEME_SEPARATOR = "://";
// The scheme of a local file URI, and the prefix that every such URI starts with.
var FILE_SCHEME = "file";
var FILE_URI_PREFIX = FILE_SCHEME + URI_SCHEME_SEPARATOR;

// The text of the XDG config placeholder. Its length is where the rest of an expanded path starts.
var XDG_CONFIG_PLACEHOLDER = "$XDG_CONFIG_HOME";
// Radix for the octal escapes that mountinfo uses for spaces and other characters.
var OCTAL_RADIX = 8;
// Index of the mount point field in a mountinfo line (the fifth field).
var MOUNTINFO_MOUNT_POINT_INDEX = 4;
// Number of octal digits in one mountinfo escape, such as the three digits that stand for a space.
var OCTAL_ESCAPE_LENGTH = 3;
// Pattern for one mountinfo escape: a backslash followed by its octal digits, with the digits captured.
var OCTAL_ESCAPE_PATTERN = new RegExp("\\\\([0-7]{" + OCTAL_ESCAPE_LENGTH + "})", "g");
// The filesystem types that mountinfo reports for network shares.
var NETWORK_FILESYSTEM_TYPES = [
    "cifs",
    "smb",
    "smb3",
    "nfs",
    "nfs4",
    "9p",
    "ceph",
    "glusterfs",
    "davfs",
    "fuse.sshfs",
    "fuse.rclone"
];
// Pattern for a URI that starts with a scheme, such as a remote IDE resource.
var URI_SCHEME_PATTERN = /^[a-z][a-z\d+.-]*:\/\//i;

// Expand a leading home shortcut or XDG config placeholder using QML-provided values.
function expand(value, home, configHome) {
    const path = String(value || "");
    if (path === "~") return home;
    if (path.startsWith("~/")) return home + path.slice(1);
    if (path === "$XDG_CONFIG_HOME") return configHome || home + "/.config";
    if (path.startsWith(XDG_CONFIG_PLACEHOLDER + "/"))
        return (configHome || home + "/.config") + path.slice(XDG_CONFIG_PLACEHOLDER.length);
    return path;
}

// Accept only absolute local paths and remove lexical dot segments.
function localPath(value) {
    if (value && typeof value === "object") {
        if (value.scheme && value.scheme !== FILE_SCHEME) return "";
        value = value.path || "";
    }
    if (typeof value !== "string" || value.includes("\u0000")) return "";
    let path = value;
    if (path.startsWith(FILE_URI_PREFIX)) {
        const match = /^file:\/\/(?:localhost)?(\/[\s\S]*)$/.exec(path);
        if (!match) return "";
        try {
            path = decodeURIComponent(match[1]);
        } catch (error) {
            // documented exception: a malformed URI is not a usable local history entry, so it is refused and the entry is skipped.
            return "";
        }
    }
    if (path.includes("\u0000") || !path.startsWith("/")) return "";
    const segments = [];
    for (const segment of path.split("/")) {
        if (!segment || segment === ".") continue;
        if (segment === "..") segments.pop();
        else segments.push(segment);
    }
    return "/" + segments.join("/");
}

// Return the containing directory, including the root for a top-level path.
function parentDirectory(path) {
    const local = localPath(path);
    if (!local) return "";
    const separator = local.lastIndexOf("/");
    return separator > 0 ? local.slice(0, separator) : "/";
}

// Preserve IDE resource URIs and normalize only local file paths.
function resourcePath(value) {
    if (value && typeof value === "object") {
        if (!value.scheme || (value.scheme === FILE_SCHEME && (!value.authority || value.authority === "localhost")))
            return localPath(value);
        if (typeof value.path !== "string" || !value.path.startsWith("/")) return "";
        return (
            String(value.scheme) +
            URI_SCHEME_SEPARATOR +
            String(value.authority || "") +
            encodeURI(value.path).replace(/#/g, "%23").replace(/\?/g, "%3F")
        );
    }
    if (typeof value !== "string" || value.includes("\u0000")) return "";
    const local = localPath(value);
    if (local) return local;
    return URI_SCHEME_PATTERN.test(value) ? value : "";
}

// Decode mountinfo paths and retain the filesystem type of each mounted location.
function shareMounts(text) {
    return String(text || "")
        .split("\n")
        .map(function (line) {
            const parts = line.split(" - ");
            const fields = parts[0].split(" ");
            if (parts.length !== 2 || fields.length <= MOUNTINFO_MOUNT_POINT_INDEX) return null;
            const mount = fields[MOUNTINFO_MOUNT_POINT_INDEX].replace(OCTAL_ESCAPE_PATTERN, function (match, digits) {
                return String.fromCharCode(parseInt(digits, OCTAL_RADIX));
            });
            const type = parts[1].split(" ")[0];
            const network = NETWORK_FILESYSTEM_TYPES.includes(type);
            return { path: mount, share: network };
        })
        .filter(Boolean)
        .sort(function (left, right) {
            return right.path.length - left.path.length;
        });
}

// A remote URI is never probed; mounted network filesystems are classified as shares.
function resourceType(path, mounts) {
    if (typeof path !== "string") return "";
    if (URI_SCHEME_PATTERN.test(path)) return ResourceType.Remote;
    if (/^\/run\/user\/[^/]+\/gvfs(?:\/|$)/.test(path)) return ResourceType.Share;
    for (const mount of mounts || []) {
        if (path === mount.path || path.startsWith(mount.path === "/" ? "/" : mount.path + "/"))
            return mount.share ? ResourceType.Share : ResourceType.Local;
    }
    return path.startsWith("/") ? ResourceType.Local : "";
}
