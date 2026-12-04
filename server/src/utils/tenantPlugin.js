const mongoose = require('mongoose');
const { tenantStorage } = require('./tenantContext');

const QUERY_HOOKS = [
  'find',
  'findOne',
  'countDocuments',
  'estimatedDocumentCount',
  'findOneAndUpdate',
  'findOneAndDelete',
  'findOneAndReplace',
  'updateOne',
  'updateMany',
  'deleteOne',
  'deleteMany',
  'distinct',
];

const tenantPlugin = (schema) => {
  if (!schema.path('institutionId')) {
    return;
  }

  for (const hook of QUERY_HOOKS) {
    schema.pre(hook, function (next) {
      const store = tenantStorage.getStore();
      if (!store) return next();
      if (this.getOptions && this.getOptions().bypassTenantFilter) return next();

      if (store.tenantId) {
        if (typeof this.getQuery === 'function' && typeof this.setQuery === 'function') {
          const current = this.getQuery() || {};
          this.setQuery({ ...current, institutionId: store.tenantId });
        } else {
          this.where({ institutionId: store.tenantId });
        }
      }
      return next();
    });
  }

  schema.pre('aggregate', function (next) {
    const store = tenantStorage.getStore();
    if (!store || !store.tenantId) return next();
    if (this.options && this.options.bypassTenantFilter) return next();

    const instId = mongoose.Types.ObjectId.isValid(String(store.tenantId))
      ? new mongoose.Types.ObjectId(String(store.tenantId))
      : store.tenantId;
    this.pipeline().unshift({ $match: { institutionId: instId } });
    return next();
  });

  const stampDocumentTenant = function (next) {
    const store = tenantStorage.getStore();
    if (!store || !store.tenantId) return next();

    if (!store.isSuperAdmin || !this.institutionId) {
      this.institutionId = store.tenantId;
    }
    return next();
  };

  schema.pre('validate', stampDocumentTenant);
  schema.pre('save', stampDocumentTenant);

  schema.pre('insertMany', function (next, docs) {
    const store = tenantStorage.getStore();
    if (!store || !store.tenantId || !Array.isArray(docs)) return next();

    for (const doc of docs) {
      if (doc && (!store.isSuperAdmin || !doc.institutionId)) {
        doc.institutionId = store.tenantId;
      }
    }
    return next();
  });
};

module.exports = tenantPlugin;
