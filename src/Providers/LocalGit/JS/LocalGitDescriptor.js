// LocalGitDescriptor.js - Declare the one folder field and the capabilities of the local Git folder source.
// Rules: Plain declaration data only: no logic beyond returning the frozen descriptor; no QML types or logging.
.pragma library
.import "./LocalGitConstants.js" as Constants
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/Values/FieldKind.js" as FieldKind
.import "../../../Plugin/JS/Contracts/Values/Comparison.js" as Comparison

// A folder source cannot open items and scans folders, so the plugin offers it only as a scanned folder.

var descriptor = Object.freeze({
    typeId: Constants.PROVIDER_TYPE,
    installations: Object.freeze([{ type: InstallationType.Native, executable: Constants.EXECUTABLE }]),
    name: Constants.DEFAULT_NAME,
    launchable: false,
    scansFolders: true,
    fields: Object.freeze([
        Object.freeze({
            key: "folder",
            kind: FieldKind.Directory,
            label: "Scan folder",
            description: "Git repositories below this folder are listed.",
            placeholder: "/home/user/projects",
            chooserTitle: "Choose folder to scan",
            comparison: Comparison.Exact
        })
    ]),
    dependents: Object.freeze({})
});

// Return the declaration consumed by the plugin's registry and folder list.
function create() {
    return descriptor;
}
