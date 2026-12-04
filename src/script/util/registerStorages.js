import BufferedMultiDefaultValueStorage from "@emcjs/core/data/storage/buffered/BufferedMultiDefaultValueStorage.js";
import BufferedDefaultValueStorage from "@emcjs/core/data/storage/buffered/BufferedDefaultValueStorage.js";
import Savestate from "gametrackerjs/savestate/Savestate.js";
import LogicCaller from "gametrackerjs/util/logic/LogicCaller.js";
import SongsResource from "../resource/SongsResource.js";
import ShopItemsStorage from "../storage/ShopItemsStorage.js";

// dungeons
Savestate.registerStorage("dungeonRewards", new BufferedDefaultValueStorage(""));

// shops
Savestate.registerStorage("shopItemsPrice", new BufferedDefaultValueStorage(0));
Savestate.registerStorage("shopItemsName", new BufferedDefaultValueStorage(""));

// gossipstones
Savestate.registerStorage("gossipstoneItems", new BufferedDefaultValueStorage(""));
Savestate.registerStorage("gossipstoneLocations", new BufferedDefaultValueStorage(""));

// songs
const songNotesStorage = new BufferedMultiDefaultValueStorage();
const songData = SongsResource.get();
for (const ref in songData) {
    songNotesStorage.setDefault(ref, songData[ref].notes);
}
Savestate.registerStorage("songNotes", songNotesStorage);

// --> register to logic caller
LogicCaller.registerStorage(Savestate.getStorage("songNotes"), "songnotes[", "]");
LogicCaller.registerStorage(ShopItemsStorage, "shopslot[", "]");
