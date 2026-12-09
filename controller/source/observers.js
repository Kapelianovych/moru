/**
 * @import { CustomElement } from "./controller.js";
 */

import { InternalController } from "./internal-controller.js";

/**
 * @template A
 * @template B
 * @typedef {Object} ObserverLike
 * @property {function(A): void} [next]
 * @property {function(B): void} [error]
 * @property {VoidFunction} [complete]
 */

/**
 * @typedef {Object} SubscriptionLike
 * @property {VoidFunction} unsubscribe
 */

/**
 * @template A
 * @template B
 * @typedef {Object} ObservableLike
 * @property {function(ObserverLike<A, B>): SubscriptionLike} subscribe
 */

/**
 * @template A
 * @template B
 * @param {ObservableLike<A, B>} observable
 */
export function Observe(observable) {
  /**
   * @param {ObserverLike<A, B>["next"] | undefined} _
   * @param {|
   *   ClassMethodDecoratorContext<CustomElement, NonNullable<ObserverLike<A, B>["next"]>>
   *   | ClassFieldDecoratorContext<CustomElement, ObserverLike<A, B>>
   * } context
   */
  return (_, context) => {
    context.addInitializer(function () {
      const consume = context.access.get(this);
      const observer =
        typeof consume === "function" ? { next: consume.bind(this) } : consume;
      initialiseSubscription(this, observable, observer);
    });
  };
}

/**
 * @template A
 * @template B
 * @param {CustomElement} classInstance
 * @param {ObservableLike<A, B>} observable
 * @param {ObserverLike<A, B>} observer
 * @returns {void}
 */
function initialiseSubscription(classInstance, observable, observer) {
  const internalController = InternalController.resolve(classInstance);
  internalController.initialisers.add(() => {
    const subscription = observable.subscribe(observer);
    internalController.disposals.add(
      subscription.unsubscribe.bind(subscription),
    );
    internalController.disposals.add(() => {
      // Initialise subscription again in case node will be reattached to DOM.
      initialiseSubscription(classInstance, observable, observer);
    });
  });
}
