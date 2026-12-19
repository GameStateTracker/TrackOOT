import BufferedIDBProxyStorage from "@emcjs/fe/data/storage/buffered/BufferedIDBProxyStorage.js";

class LogicGlitchedStorage extends BufferedIDBProxyStorage {

    constructor() {
        super("logics_glitched");
    }

}

const storage = new LogicGlitchedStorage();

export default await storage.awaitLoaded();
