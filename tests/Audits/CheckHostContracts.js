// CheckHostContracts.js - Compare the members that test stand-ins declare with the members the installed Dux host declares.
// Rules: Pure text comparison: it reads the sources it is given and never runs a process. Members that a base type provides are read from the base file when it is found; a base that cannot be found makes the comparison unverified for missing names rather than reporting them as missing.

"use strict";

const { maskedStructure } = require("./QmlSource.js");

// Base types that add no members the audit needs to read from a file.
const BUILT_IN_BASE_TYPES = new Set([
    "Item",
    "Rectangle",
    "QtObject",
    "Singleton",
    "Text",
    "MouseArea",
    "Column",
    "Row",
    "ColumnLayout",
    "RowLayout"
]);
// The longest chain of base files that one component may inherit through before the audit stops following it.
const MAXIMUM_BASE_DEPTH = 8;
// A property declaration: an optional required keyword, the type, then the name.
const propertyPattern = /\b(required\s+)?property\s+([\w.<>[\]]+)\s+(\w+)/g;
// A method declaration with its parameter list.
const functionPattern = /\bfunction\s+(\w+)\s*\(([^)]*)\)/g;
// The first component type of a file, which is the base type that the file extends.
const rootTypePattern = /^\s*([A-Za-z_][\w.]*)\s*\{/m;

// Return the members a file declares at its top level, keeping only text outside nested braces.
function topLevelSource(source) {
    const masked = maskedStructure(source);
    let depth = 0;
    let visible = "";
    for (const character of masked) {
        if (character === "\n") visible += "\n";
        else if (character === "{") depth++;
        else if (character === "}") depth--;
        else if (depth <= 1) visible += character;
    }
    return visible;
}

// Read the properties and methods a file declares itself, not the ones it inherits.
function ownMembers(source) {
    const visible = topLevelSource(source);
    const properties = new Map(
        [...visible.matchAll(propertyPattern)].map(([, requiredKeyword, type, name]) => [
            name,
            { type, required: !!requiredKeyword }
        ])
    );
    const methods = new Map(
        [...visible.matchAll(functionPattern)].map(([, name, parameters]) => [
            name,
            parameters.trim() ? parameters.split(",").length : 0
        ])
    );
    return { properties, methods };
}

// Read a file's own members plus the members of its base types, following the base chain while the base files are found.
function collectMembers(source, resolveBase, depth = 0) {
    const own = ownMembers(source);
    const result = { properties: new Map(own.properties), methods: new Map(own.methods), unverified: false };
    const rootMatch = rootTypePattern.exec(maskedStructure(source));
    const base = rootMatch ? rootMatch[1] : "";
    if (!base || BUILT_IN_BASE_TYPES.has(base) || depth >= MAXIMUM_BASE_DEPTH) return result;
    const baseSource = resolveBase(base);
    if (baseSource === null) return { ...result, unverified: true };
    const inherited = collectMembers(baseSource, resolveBase, depth + 1);
    for (const [name, property] of inherited.properties)
        if (!result.properties.has(name)) result.properties.set(name, property);
    for (const [name, count] of inherited.methods) if (!result.methods.has(name)) result.methods.set(name, count);
    return { ...result, unverified: inherited.unverified };
}

// Report the differences between a host component and a stand-in that claims to mirror it.
// The options name the base resolver, which returns a base file's text or null, and the members that the stand-in adds for tests.
function contractErrors(actualSource, doubleSource, options = {}) {
    const resolveBase = options.resolveBase || (() => null);
    const testOnly = new Set(options.testOnly || []);
    const actual = collectMembers(actualSource, resolveBase);
    const double = ownMembers(doubleSource);
    const errors = [];
    for (const [name, property] of actual.properties)
        if (property.required && !double.properties.get(name)?.required)
            errors.push(`Required host property ${name} is missing or optional in the double.`);
    for (const [name, property] of double.properties) {
        if (testOnly.has(name)) continue;
        const host = actual.properties.get(name);
        if (!host) {
            if (!actual.unverified) errors.push(`Property ${name} is not declared by the installed host.`);
        } else if (
            ![host.type, property.type].some((type) => type === "alias" || type === "var") &&
            host.type !== property.type
        ) {
            errors.push(`Property ${name} differs: host ${host.type}, double ${property.type}.`);
        }
    }
    for (const [name, argumentCount] of double.methods) {
        if (name.startsWith("_") || testOnly.has(name)) continue;
        if (!actual.methods.has(name)) {
            if (!actual.unverified) errors.push(`Method ${name} is not declared by the installed host.`);
        } else if (actual.methods.get(name) !== argumentCount) {
            errors.push(`Method ${name} does not match the installed host signature.`);
        }
    }
    return errors;
}

module.exports = { contractErrors };
