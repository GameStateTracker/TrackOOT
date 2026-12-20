import CustomElement from "@emcjs/fe/ui/element/CustomElement.js";
import "@emcjs/fe/ui/i18n/I18nTooltip.js";
import "@emcjs/fe/ui/icon/FontIcon.js";
import {ClientTypes} from "gametrackerjs/util/rtc/multiplayer/config/MultiplayerConfig.js";

import STYLE from "./MultiplayerUser.js.css" assert {type: "css"};
import TPL from "./MultiplayerUser.js.html" assert {type: "html"};

const ICON_MAP = {
    "host": "crown",
    "player": "profile",
    "spectator": "eye"
};

export default class MultiplayerUser extends CustomElement {

    #iconTooltipEl;

    #iconEl;

    #nameEl;

    constructor() {
        super();
        TPL.apply(this.shadowRoot);
        STYLE.apply(this.shadowRoot);
        /* --- */
        this.#iconTooltipEl = this.shadowRoot.getElementById("icon-tooltip");
        this.#iconEl = this.shadowRoot.getElementById("icon");
        this.#nameEl = this.shadowRoot.getElementById("name");
    }

    get name() {
        return this.getAttribute("name");
    }

    set name(val) {
        this.setAttribute("name", val);
    }

    get role() {
        return this.getAttribute("role");
    }

    set role(val) {
        this.setAttribute("role", val);
    }

    static get observedAttributes() {
        return ["name", "role"];
    }

    attributeChangedCallback(name, oldValue, newValue) {
        switch (name) {
            case "role": {
                if (oldValue != newValue) {
                    const tooltipContent = ClientTypes.get(newValue)?.label ?? "";
                    this.#iconTooltipEl.i18nTooltip = tooltipContent;
                    this.#iconEl.setAttribute("title", newValue);
                    this.#iconEl.icon = ICON_MAP[newValue] ?? "question-circle";
                }
            } break;
            case "name": {
                if (oldValue != newValue) {
                    this.#nameEl.innerText = newValue;
                }
            } break;
        }
    }

}

customElements.define("ootrt-multiplayer-user", MultiplayerUser);
