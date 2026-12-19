import BufferedIDBProxyStorage from "@emcjs/fe/data/storage/buffered/BufferedIDBProxyStorage.js";

class LogicStorage extends BufferedIDBProxyStorage {

    constructor() {
        super("logics");
    }

}

const storage = new LogicStorage();

export default await storage.awaitLoaded();
