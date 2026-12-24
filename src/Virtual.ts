import {
  AccessibilityNode,
  createAccessibilityTree,
} from "./createAccessibilityTree";
import { commands, type VirtualCommands } from "./commands/index";
import {
  ERR_VIRTUAL_MISSING_CONTAINER,
  ERR_VIRTUAL_NOT_STARTED,
} from "./errors";
import { type UserEvent, userEvent } from "@testing-library/user-event";
import { AccessibilityTreeIndex } from "./AccessibilityTreeIndex";
import { getElementNode } from "./commands/getElementNode";
import { flattenTree } from "./flattenTree";
import { getItemText } from "./getItemText";
import { getLiveSpokenPhrase } from "./getLiveSpokenPhrase";
import { getSpokenPhrase } from "./getSpokenPhrase";
import { observeDOM } from "./observeDOM";
import { tick } from "./tick";
import type { VirtualCommandArgs } from "./commands/types";
