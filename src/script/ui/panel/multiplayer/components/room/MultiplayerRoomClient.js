import ToastPosition from "@emcjs/fe/enum/toast/ToastPosition.js";
import CustomElement from "@emcjs/fe/ui/element/CustomElement.js";
import "@emcjs/fe/ui/i18n/I18nLabel.js";
import "@emcjs/fe/ui/icon/FontIcon.js";
import "@emcjs/fe/ui/SignalIndicator.js";
import Toast from "@emcjs/fe/util/toast/Toast.js";
import MultiplayerClient from "gametrackerjs/util/rtc/multiplayer/peer/MultiplayerClient.js";

import MultiplayerControllerInst from "../../../../../util/rtc/MultiplayerControllerInst.js";
import "../logger/MultiplayerLogger.js";
import "./entry/MultiplayerUser.js";

import STYLE from "./MultiplayerRoomClient.js.css" assert {type: "css"};
import TPL from "./MultiplayerRoomClient.js.html" assert {type: "html"};

const PING_DEBOUNCE_TIME = 10000;
const PING_TIMEOUT_TIME = 1000;

export default class MultiplayerRoomClient extends CustomElement {

    #pingTimestamp;

    #pingTimeout;

    #pingScheduleTimer;

    #roomNameEl;

    #disconnectEl;

    #signalIndicatorEl;

    constructor() {
        super();
        TPL.apply(this.shadowRoot);
        STYLE.apply(this.shadowRoot);
        /* --- */
        this.#roomNameEl = this.shadowRoot.getElementById("room-name");
        this.#disconnectEl = this.shadowRoot.getElementById("disconnect");
        this.#signalIndicatorEl = this.shadowRoot.getElementById("signal-indicator");

        this.#disconnectEl.addEventListener("click", async () => {
            const rtcPeer = MultiplayerControllerInst.getPeer();
            if (rtcPeer instanceof MultiplayerClient) {
                await rtcPeer.disconnect();
            }
            this.dispatchEvent(new Event("disconnected"));
        });
        MultiplayerControllerInst.addEventListener("disconnected", () => {
            Toast.warn({
                text: "Multiplayer: Connection lost",
                position: ToastPosition.BOTTOM_CENTER
            });
            this.dispatchEvent(new Event("disconnected"));
        });
        MultiplayerControllerInst.addEventListener("ping", (event) => {
            const {
                time, sendTime
            } = event.data;
            if (this.#pingTimestamp === sendTime) {
                clearTimeout(this.#pingTimeout);
                this.#pingTimeout = null;
                this.#pingTimestamp = null;
                this.#shedulePing();
                // update icon
                this.#signalIndicatorEl.ping = time;
            }
        });
    }

    #shedulePing() {
        if (MultiplayerControllerInst.isConnected() && this.#pingTimestamp == null && this.#pingScheduleTimer == null) {
            this.#pingScheduleTimer = setTimeout(() => {
                this.#pingScheduleTimer = null;
                this.#ping();
            }, PING_DEBOUNCE_TIME);
        }
    }

    #ping() {
        this.#pingTimestamp = MultiplayerControllerInst.ping();
        if (this.#pingTimestamp != null) {
            this.#pingTimeout = setTimeout(() => {
                this.#pingTimeout = null;
                this.#pingTimestamp = null;
                this.#signalIndicatorEl.ping = null;
                this.#shedulePing();
            }, PING_TIMEOUT_TIME);
        }
    }

    initRoom() {
        const rtcPeer = MultiplayerControllerInst.getPeer();
        if (rtcPeer instanceof MultiplayerClient) {
            this.#roomNameEl.innerText = rtcPeer.roomName;
            this.#ping();
        }
    }

    updateRoom(data) {
        this.innerHTML = "";
        if (data.host) {
            const el = document.createElement("ootrt-multiplayer-user");
            el.name = data.host;
            el.role = "host";
            this.append(el);
        }
        if (data.players) {
            for (const inst of data.players) {
                const el = document.createElement("ootrt-multiplayer-user");
                el.name = inst;
                el.role = "player";
                if (inst == MultiplayerControllerInst.getPeer().username) {
                    this.prepend(el);
                } else {
                    this.append(el);
                }
            }
        }
        if (data.spectators) {
            for (const inst of data.spectators) {
                const el = document.createElement("ootrt-multiplayer-user");
                el.name = inst;
                el.role = "spectator";
                if (inst == MultiplayerControllerInst.getPeer().username) {
                    this.prepend(el);
                } else {
                    this.append(el);
                }
            }
        }
    }

}

customElements.define("ootrt-multiplayer-room-client", MultiplayerRoomClient);
