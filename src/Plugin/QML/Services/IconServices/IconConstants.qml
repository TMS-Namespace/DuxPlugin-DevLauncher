// IconConstants.qml - Declare the icon constants that hold addresses, so the icon service keeps no URL literal.
// Rules: Constants here are declared once with a comment each; this singleton holds values only, with no logic.
pragma Singleton

import QtQml

QtObject {
    // The URL scheme prefix of an icon that is already a local file address, which is used as it is.
    readonly property string fileUrlPrefix: "file://"
}
