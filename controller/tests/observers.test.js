/**
 * @import { ObserverLike, SubscriptionLike, ObservableLike } from "../source/observers.js";
 */

import { Controller, Observe } from "@moru/controller";
import { vi, describe, expect, test } from "vitest";

import { render } from "./render.js";

/**
 * @implements {ObservableLike<number, never>}
 */
class Store {
  #value = 0;
  /**
   * @type {Set<ObserverLike<number, never>>}
   */
  #subscribers = new Set();

  get value() {
    return this.#value;
  }

  set value(value) {
    this.#value = value;
    this.#subscribers.forEach((observer) => {
      observer.next?.(value);
    });
  }

  /**
   * @param {ObserverLike<number, never>} observer
   * @returns {SubscriptionLike}
   */
  subscribe(observer) {
    this.#subscribers.add(observer);

    return {
      unsubscribe: () => {
        this.#subscribers.delete(observer);
      },
    };
  }
}

/**
 * @param {ObserverLike<number, never>} value
 * @returns {SubscriptionLike}
 */
function defaultSubscribe(value) {
  return { unsubscribe() {} };
}

describe("observers", () => {
  test("observe subscribes to observable when element is mounted", () => {
    const fn = vi.fn(defaultSubscribe);
    const store = new Store();
    store.subscribe = fn;

    @Controller()
    class ObserverTestElement extends HTMLElement {
      @Observe(store)
      foo() {}
    }

    const container = render("");

    const observerTestElement = document.createElement("observer-test");

    expect(fn).not.toHaveBeenCalledOnce();
    container.append(observerTestElement);
    expect(fn).toHaveBeenCalledOnce();
  });

  test("subscriber method is running when observable emits a value", () => {
    const fn = vi.fn();
    const store = new Store();

    @Controller()
    class ObserverTest1Element extends HTMLElement {
      /**
       * @param {number} value
       */
      @Observe(store)
      foo(value) {
        fn(value);
      }
    }

    render(`
      <observer-test1 />
    `);

    store.value = 1;

    expect(fn).toHaveBeenCalledExactlyOnceWith(1);
  });

  test("element unsubscribes when it is disconnected from DOM", () => {
    const fn = vi.fn();
    const store = new Store();

    @Controller()
    class ObserverTest2Element extends HTMLElement {
      /**
       * @param {number} value
       */
      @Observe(store)
      foo(value) {
        fn(value);
      }
    }

    const container = render(`
      <observer-test2 />
    `);

    container.firstElementChild?.remove();

    store.value = 1;

    expect(fn).not.toHaveBeenCalled();
  });

  test("element resubscribes when it is connected to DOM again", () => {
    const fn = vi.fn();
    const store = new Store();

    @Controller()
    class ObserverTest3Element extends HTMLElement {
      /**
       * @param {number} value
       */
      @Observe(store)
      foo(value) {
        fn(value);
      }
    }

    const container = render(`
      <observer-test3 />
    `);

    const observerTestElement =
      /**
       * @type {ObserverTest3Element}
       */
      (container.firstElementChild);

    container.removeChild(observerTestElement);
    container.append(observerTestElement);

    store.value = 1;

    expect(fn).toHaveBeenCalledOnce();
  });

  test("field observer receives emitted values", () => {
    const fn = vi.fn();
    const store = new Store();

    @Controller()
    class ObserverFieldElement extends HTMLElement {
      @Observe(store)
      observer = { next: fn };
    }

    render("<observer-field />");
    store.value = 1;

    expect(fn).toHaveBeenCalledExactlyOnceWith(1);
  });

  test("subscriber method is called with its element as this", () => {
    const store = new Store();

    @Controller()
    class BoundObserverElement extends HTMLElement {
      value = 0;

      /**
       * @param {number} value
       */
      @Observe(store)
      update(value) {
        this.value = value;
      }
    }

    const container = render("<bound-observer />");
    const element =
      /**
       * @type {BoundObserverElement}
       */ (container.firstElementChild);

    store.value = 7;

    expect(element.value).toBe(7);
  });

  test("subscription is unsubscribed once when element disconnects", () => {
    const unsubscribe = vi.fn();
    const store = { subscribe: vi.fn(() => ({ unsubscribe })) };

    @Controller()
    class UnsubscribeObserverElement extends HTMLElement {
      @Observe(store)
      foo() {}
    }

    const container = render("<unsubscribe-observer />");
    container.firstElementChild?.remove();

    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  test("repeated reconnections keep one active subscription", () => {
    const store = new Store();
    const fn = vi.fn();

    @Controller()
    class ReconnectObserverElement extends HTMLElement {
      /**
       * @param {number} value
       */
      @Observe(store)
      foo(value) {
        fn(value);
      }
    }

    const container = render("<reconnect-observer />");
    const element =
      /**
       * @type {ReconnectObserverElement}
       */
      (container.firstElementChild);

    for (let index = 0; index < 3; index += 1) {
      container.removeChild(element);
      container.append(element);
    }

    store.value = 1;

    expect(fn).toHaveBeenCalledOnce();
  });

  test("disconnecting one element leaves other subscribers active", () => {
    const store = new Store();
    const first = vi.fn();
    const second = vi.fn();

    @Controller()
    class IndependentObserverElement extends HTMLElement {
      /**
       * @param {number} value
       */
      @Observe(store)
      foo(value) {
        this.callback(value);
      }

      /**
       * @param {unknown} _
       */
      callback(_) {}
    }

    const container = render("");
    const firstElement =
      /**
       * @type {IndependentObserverElement}
       */
      (document.createElement("independent-observer"));
    const secondElement =
      /**
       * @type {IndependentObserverElement}
       */
      (document.createElement("independent-observer"));
    firstElement.callback = first;
    secondElement.callback = second;
    container.append(firstElement, secondElement);
    firstElement.remove();

    store.value = 1;

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledExactlyOnceWith(1);
  });
});
