"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyRedaction = applyRedaction;
exports.getTextNodes = getTextNodes;
function applyRedaction(textNode, preset, textRange) {
    const { textMode, style } = preset;
    if (textRange) {
        applyPartialRedaction(textNode, preset, textRange);
    }
    else {
        switch (textMode) {
            case 'hidden':
                applyHiddenMode(textNode, style);
                break;
            case 'visible':
                applyVisibleMode(textNode, style);
                break;
            case 'negative':
                applyNegativeMode(textNode, style);
                break;
            case 'outline':
                applyOutlineMode(textNode, style);
                break;
        }
    }
}
function applyPartialRedaction(textNode, preset, textRange) {
    const { style } = preset;
    const bbox = getTextRangeBoundingBox(textNode, textRange.start, textRange.end);
    if (!bbox) {
        applyHiddenMode(textNode, style);
        return;
    }
    const rect = figma.createRectangle();
    const { padding } = style;
    rect.resize(bbox.width + padding.left + padding.right, bbox.height + padding.top + padding.bottom);
    rect.x = bbox.x - padding.left;
    rect.y = bbox.y - padding.top;
    rect.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
    rect.cornerRadius = style.cornerRadius;
    if (style.rotationVariance) {
        const rotation = (Math.random() - 0.5) * 2 * style.rotationVariance;
        rect.rotation = rotation;
    }
    if (style.heightVariance) {
        const heightVariation = (Math.random() - 0.5) * 2 * style.heightVariance;
        const newHeight = rect.height + heightVariation;
        rect.resize(rect.width, newHeight);
    }
    if (style.effects) {
        rect.effects = style.effects;
    }
    if (style.strokeWeight && style.strokeColor) {
        rect.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
        rect.strokeWeight = style.strokeWeight;
    }
    const parent = textNode.parent;
    if (parent) {
        const index = parent.children.indexOf(textNode);
        if (index !== -1) {
            parent.insertChild(index + 1, rect);
        }
        else {
            parent.appendChild(rect);
        }
    }
}
function getTextRangeBoundingBox(textNode, start, end) {
    const selectedText = textNode.characters.substring(start, end);
    if (selectedText.length === 0) {
        return null;
    }
    let minX = textNode.width;
    let minY = textNode.height;
    let maxX = 0;
    let maxY = 0;
    for (let i = start; i < end; i++) {
        const charBbox = getCharacterBoundingBox(textNode, i);
        if (charBbox) {
            minX = Math.min(minX, charBbox.x);
            minY = Math.min(minY, charBbox.y);
            maxX = Math.max(maxX, charBbox.x + charBbox.width);
            maxY = Math.max(maxY, charBbox.y + charBbox.height);
        }
    }
    if (minX > maxX || minY > maxY) {
        return null;
    }
    return {
        x: textNode.x + minX,
        y: textNode.y + minY,
        width: maxX - minX,
        height: maxY - minY
    };
}
function getCharacterBoundingBox(textNode, charIndex) {
    const parent = textNode.parent;
    if (!parent)
        return null;
    try {
        const tempNode = textNode.clone();
        const textBefore = textNode.characters.substring(0, charIndex);
        const textAt = textNode.characters.substring(0, charIndex + 1);
        tempNode.characters = textBefore;
        const startX = tempNode.width;
        tempNode.characters = textAt;
        const endX = tempNode.width;
        const charWidth = endX - startX;
        const fontSize = tempNode.fontSize;
        const charHeight = typeof fontSize === 'number' ? fontSize : 12;
        const segments = textNode.getStyledTextSegments(['lineHeight']);
        let lineHeight = charHeight * 1.2;
        if (segments.length > 0 && segments[0].lineHeight) {
            const lh = segments[0].lineHeight;
            if (typeof lh === 'number') {
                lineHeight = lh;
            }
        }
        tempNode.remove();
        const textBeforeFull = textNode.characters.substring(0, charIndex);
        const estimatedLine = Math.floor(startX / textNode.width);
        return {
            x: startX % textNode.width,
            y: estimatedLine * lineHeight,
            width: charWidth,
            height: charHeight
        };
    }
    catch (error) {
        return null;
    }
}
function applyHiddenMode(textNode, style) {
    const rect = createRedactionRect(textNode, style);
    const parent = textNode.parent;
    if (parent) {
        const index = parent.children.indexOf(textNode);
        if (index !== -1) {
            parent.insertChild(index + 1, rect);
        }
        else {
            parent.appendChild(rect);
        }
    }
}
function applyVisibleMode(textNode, style) {
    const rect = createRedactionRect(textNode, style);
    const parent = textNode.parent;
    if (parent) {
        const textIndex = parent.children.indexOf(textNode);
        if (textIndex !== -1) {
            parent.insertChild(textIndex, rect);
        }
        else {
            parent.appendChild(rect);
        }
    }
}
function applyNegativeMode(textNode, style) {
    const rect = createRedactionRect(textNode, style);
    const parent = textNode.parent;
    if (parent) {
        const textIndex = parent.children.indexOf(textNode);
        if (textIndex !== -1) {
            parent.insertChild(textIndex, rect);
        }
        else {
            parent.appendChild(rect);
        }
        if (style.textColor) {
            textNode.fills = [{ type: 'SOLID', color: style.textColor, opacity: style.textOpacity || 1 }];
        }
    }
}
function applyOutlineMode(textNode, style) {
    textNode.textDecoration = figma.mixed;
}
function createRedactionRect(textNode, style) {
    const { x, y, width, height } = textNode;
    const { padding } = style;
    const rect = figma.createRectangle();
    rect.resize(width + padding.left + padding.right, height + padding.top + padding.bottom);
    rect.x = x - padding.left;
    rect.y = y - padding.top;
    rect.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
    rect.cornerRadius = style.cornerRadius;
    if (style.rotationVariance) {
        const rotation = (Math.random() - 0.5) * 2 * style.rotationVariance;
        rect.rotation = rotation;
    }
    if (style.heightVariance) {
        const heightVariation = (Math.random() - 0.5) * 2 * style.heightVariance;
        const newHeight = rect.height + heightVariation;
        rect.resize(rect.width, newHeight);
    }
    if (style.effects) {
        rect.effects = style.effects;
    }
    if (style.strokeWeight && style.strokeColor) {
        rect.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
        rect.strokeWeight = style.strokeWeight;
    }
    return rect;
}
function createRedactionFrame(textNode, style) {
    const { x, y, width, height } = textNode;
    const { padding } = style;
    const frame = figma.createFrame();
    frame.resize(width + padding.left + padding.right, height + padding.top + padding.bottom);
    frame.x = x - padding.left;
    frame.y = y - padding.top;
    frame.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
    frame.cornerRadius = style.cornerRadius;
    frame.layoutMode = 'NONE';
    if (style.effects) {
        frame.effects = style.effects;
    }
    if (style.strokeWeight && style.strokeColor) {
        frame.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
        frame.strokeWeight = style.strokeWeight;
    }
    return frame;
}
function getTextNodes(selection) {
    const textNodes = [];
    function traverse(node) {
        if (node.type === 'TEXT') {
            textNodes.push(node);
        }
        else if ('children' in node) {
            for (const child of node.children) {
                traverse(child);
            }
        }
    }
    for (const node of selection) {
        traverse(node);
    }
    return textNodes;
}
