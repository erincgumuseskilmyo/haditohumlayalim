// net.js
// Kurulumsuz, statik web uyumlu gerçek zamanlı iletişim katmanı.
// Aynı anda birden fazla WSS MQTT sunucusuna (HiveMQ + EMQX) ve yerel BroadcastChannel'a
// bağlanarak hem internet (mobil veri / farklı ağlar) hem de aynı cihaz sekmeleri
// üzerinden kesintisiz çift yönlü iletişim sağlar.

(function () {
  const TOPIC_PREFIX = "btm-aksaray-quiz-v1";

  const BROKERS = [
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://broker.emqx.io:8084/mqtt",
  ];

  function uid(prefix) {
    return (
      (prefix ? prefix + "_" : "") +
      Date.now().toString(36) +
      "_" +
      Math.random().toString(36).slice(2, 8)
    );
  }

  class NetRoom {
    /**
     * @param {object} opts
     * @param {string} opts.pin       - 6 haneli oda PIN kodu
     * @param {"host"|"player"} opts.role
     * @param {function} [opts.onState]       - (stateObj) => void (player için)
     * @param {function} [opts.onClientEvent] - (eventObj) => void (host için)
     * @param {function} [opts.onStatus]      - ({ online, connectedBrokers, localOnly }) => void
     */
    constructor(opts) {
      this.pin = String(opts.pin).replace(/\D/g, "");
      this.role = opts.role;
      this.onState = opts.onState || function () {};
      this.onClientEvent = opts.onClientEvent || function () {};
      this.onStatus = opts.onStatus || function () {};

      this.stateTopic = `${TOPIC_PREFIX}/${this.pin}/state`;
      this.clientTopic = `${TOPIC_PREFIX}/${this.pin}/client`;

      this.clients = [];
      this.connectedSet = new Set();
      this.seenIds = new Set();
      this.seenQueue = [];
      this.lastHostSeq = {}; // hostId -> son uygulanan seq
      this.lastPublishedState = null;
      this.destroyed = false;
      this.bc = null;

      this._initBroadcastChannel();
      this._initMqttBrokers();
    }

    _rememberId(id) {
      if (!id) return false;
      if (this.seenIds.has(id)) return true;
      this.seenIds.add(id);
      this.seenQueue.push(id);
      if (this.seenQueue.length > 600) {
        const oldest = this.seenQueue.shift();
        this.seenIds.delete(oldest);
      }
      return false;
    }

    _emitStatus() {
      if (this.destroyed) return;
      const count = this.connectedSet.size;
      this.onStatus({
        online: count > 0,
        connectedBrokers: count,
        localOnly: count === 0 && Boolean(this.bc),
      });
    }

    _initBroadcastChannel() {
      if (typeof BroadcastChannel === "undefined") return;
      try {
        this.bc = new BroadcastChannel(`${TOPIC_PREFIX}-${this.pin}`);
        this.bc.onmessage = (ev) => {
          if (this.destroyed || !ev.data) return;
          const pkt = ev.data;
          if (pkt._bcQueryState && this.role === "host" && this.lastPublishedState) {
            this.bc.postMessage({ channel: "state", payload: this.lastPublishedState });
            return;
          }
          if (pkt.channel === "state" && this.role === "player") {
            this._handleIncomingState(pkt.payload);
          } else if (pkt.channel === "client" && this.role === "host") {
            this._handleIncomingClientEvent(pkt.payload);
          }
        };

        if (this.role === "player") {
          this.bc.postMessage({ _bcQueryState: true });
        }
      } catch (_) {
        this.bc = null;
      }
    }

    _initMqttBrokers() {
      if (typeof window.mqtt === "undefined") {
        this._emitStatus();
        return;
      }

      BROKERS.forEach((url, idx) => {
        try {
          const client = window.mqtt.connect(url, {
            clientId: uid(`btm_${this.role}_${idx}`),
            clean: true,
            connectTimeout: 8000,
            reconnectPeriod: 3000,
            keepalive: 30,
          });

          client.on("connect", () => {
            if (this.destroyed) {
              client.end(true);
              return;
            }
            this.connectedSet.add(url);
            this._emitStatus();

            if (this.role === "host") {
              client.subscribe(this.clientTopic, { qos: 1 });
              if (this.lastPublishedState) {
                client.publish(
                  this.stateTopic,
                  JSON.stringify(this.lastPublishedState),
                  { qos: 1, retain: true }
                );
              }
            } else {
              client.subscribe(this.stateTopic, { qos: 1 });
            }
          });

          client.on("message", (topic, messageBuffer) => {
            if (this.destroyed) return;
            let data = null;
            try {
              const raw = messageBuffer.toString();
              if (!raw) return;
              data = JSON.parse(raw);
            } catch (_) {
              return;
            }
            if (!data) return;

            if (topic === this.stateTopic && this.role === "player") {
              this._handleIncomingState(data);
            } else if (topic === this.clientTopic && this.role === "host") {
              this._handleIncomingClientEvent(data);
            }
          });

          const markDisconnected = () => {
            if (this.connectedSet.delete(url)) {
              this._emitStatus();
            }
          };

          client.on("close", markDisconnected);
          client.on("offline", markDisconnected);
          client.on("error", () => {});

          this.clients.push(client);
        } catch (_) {
          // Diğer broker ile devam edilir
        }
      });

      this._emitStatus();
    }

    _handleIncomingState(data) {
      if (!data || data.t !== "state") return;
      if (this._rememberId(data.msgId)) return;

      if (data.hostId && typeof data.seq === "number") {
        const prevSeq = this.lastHostSeq[data.hostId] || 0;
        if (data.seq < prevSeq) return;
        this.lastHostSeq[data.hostId] = data.seq;
      }

      this.onState(data);
    }

    _handleIncomingClientEvent(data) {
      if (!data || !data.t) return;
      if (this._rememberId(data.msgId)) return;
      this.onClientEvent(data);
    }

    /** Host tarafından tüm oyunculara güncel oda durumunu yayınlar (retained). */
    publishState(stateObj) {
      if (this.destroyed || this.role !== "host") return;
      const packet = Object.assign({}, stateObj, {
        t: "state",
        msgId: uid("st"),
      });
      this.lastPublishedState = packet;

      if (this.bc) {
        try {
          this.bc.postMessage({ channel: "state", payload: packet });
        } catch (_) {}
      }

      const json = JSON.stringify(packet);
      this.clients.forEach((client) => {
        if (client.connected) {
          try {
            client.publish(this.stateTopic, json, { qos: 1, retain: true });
          } catch (_) {}
        }
      });
    }

    /** Oyuncu tarafından host'a olay (join, answer, leave) gönderir. */
    sendClientEvent(eventObj) {
      if (this.destroyed || this.role !== "player") return;
      const packet = Object.assign({}, eventObj, {
        msgId: uid("ev"),
      });

      if (this.bc) {
        try {
          this.bc.postMessage({ channel: "client", payload: packet });
        } catch (_) {}
      }

      const json = JSON.stringify(packet);
      this.clients.forEach((client) => {
        if (client.connected) {
          try {
            client.publish(this.clientTopic, json, { qos: 1, retain: false });
          } catch (_) {}
        }
      });
    }

    /** Odayı kapatır ve retained state'i temizler. */
    closeRoom(hostId, seq) {
      if (this.role === "host" && !this.destroyed) {
        this.publishState({
          hostId: hostId,
          seq: seq || 999999,
          pin: this.pin,
          phase: "closed",
          players: [],
        });
      }
      this.destroy();
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      if (this.bc) {
        try {
          this.bc.close();
        } catch (_) {}
        this.bc = null;
      }
      this.clients.forEach((client) => {
        try {
          client.end(true);
        } catch (_) {}
      });
      this.clients = [];
      this.connectedSet.clear();
    }
  }

  window.NetRoom = NetRoom;
  window.btmUid = uid;
})();
