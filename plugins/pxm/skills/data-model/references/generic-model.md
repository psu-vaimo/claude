# Generic data model (gdm)

One vocabulary to describe the data model of any PIM, SDM or ecom system. **State the client model once
in these terms, then map it per system.** It is the neutral layer rule 2 asks for: logical first,
platform expression second.

**Source of truth:** https://ord.psu.se/psu-vaimo/AgentPARA/resources/gdm/model-v0.txt — version 1.0,
2026-12-19. This file is a digest. Where they disagree, the model file wins. Per-system mapping files
(platform term, expression, limits, compromises) sit next to it in `resources/gdm/`.

## Principles

- **Logical first.** Describe what is true about the products, then how each system expresses it.
- **Every mapping records its compromises** and never silently changes the logical model.
- **Ownership is part of the model:** each attribute has one authoritative system.
- **Every system owns its own model.** Some also map another system's model onto theirs: SDM maps
  Akeneo entities into its own; Occtoo has source, card and destination models and maps sources into
  cards.
- Prices and stock are out of scope, recorded only as a pointer to the owning system.

## Entities

| Entity | Definition |
|---|---|
| **System** | A platform instance in the landscape. Role: record, enrichment, unification, presentation, supplier intake |
| **Item type** | A kind of thing with its own lifecycle: product, variant, bundle, supplier, brand, document |
| **Item** | One record of an item type. System id (GUID, UUID) and business ids (SKU, GTIN) kept apart: business ids change, system ids don't |
| **Variation** | Parent-to-child structure inside an item type. `levels` = variant levels below the root, tiers = levels + 1. Axis: the attribute that tells siblings apart, with a level and a scope rule |
| **Attribute** | A definition: code, label, data type, cardinality, plus level, scope dimensions, scope values, owner, derived, unit |
| **Attribute group** | Grouping of attributes for display and permissions |
| **Contract** | Which attributes an item has and which are required, per scope. Source: assigned (family), classification-driven, per item, or set by the target |
| **Value list** | Closed set of options for a select attribute. Becomes a reference item type when options carry their own attributes. Can depend on a parent list |
| **Classification** | A tree of nodes that items belong to. Purpose: navigation, product type, channel selection, assortment, supplier taxonomy |
| **Relation type** | Directed link between items (accessory, spare part, bundle item, replacement), with direction, cardinality, optional quantity and own attributes |
| **Asset** | Media or document with its own metadata, linked to items or classification nodes |
| **Scope dimension** | An axis values can vary by: locale, channel, market, context, store view. Kind: value scope or structure. Publish state can be per scope |
| **Readiness rule** | Completeness or validation per scope value. Target, threshold (count or percent), enforcement (blocking or advisory) |
| **Packaging level** | Trade item hierarchy under an item: base unit, inner pack, case, pallet. Most systems flatten it into prefixed attributes |
| **Rule** | Sets or checks values from other attributes, reference records or classification. Kind: derive, copy, default, validate |
| **Workflow** | Approval steps on item creation or attribute change |
| **Lifecycle state** | Item states such as prospect, active, discontinued. Can move ownership between systems |
| **Partition** | Access or ownership split of items: inriver segment, Bluestone catalog access policy, Akeneo permissions (EE) |

Attribute data types: text, rich text, number, measurement, price, boolean, date, select, multi select,
reference, asset, table, identifier. Where a system has no measurement type, unit is a second attribute.

## Ord types

For writing a model in Ord. Names start with `gdm-` so they never clash with other types. Fields hold
only what is filtered or compared; platform terms and compromises stay as child lines.

`gdm-system` · `gdm-item-type` · `gdm-variation` · `gdm-attribute` · `gdm-attribute-group` ·
`gdm-contract` · `gdm-value-list` · `gdm-classification` · `gdm-relation` · `gdm-asset` · `gdm-scope` ·
`gdm-readiness` · `gdm-packaging` · `gdm-rule` · `gdm-workflow` · `gdm-lifecycle` · `gdm-partition`

Item has no type of its own: items are the records of a `gdm-item-type`.

## System by concept

Quick comparison only. Limits and sources are in each system's mapping file, and `platforms.md` grades
what is verified.

| Concept | Akeneo | inriver | Bluestone | Shopify | Adobe Commerce | commercetools | Occtoo |
|---|---|---|---|---|---|---|---|
| Item type | product, product model, reference entity record | EntityType, any | Single, Variant, Variant group, Family, Bundle | product, metaobject | product type (simple, configurable, bundle…) | ProductType, custom object | card |
| Variation levels | 1 or 2 (≤ 3 tiers), max 5 axes per family variant | unlimited, links | up to 2 (family, group, variant) | 1, max 3 options | 1 | 1 | card per level joined by relations, no inheritance |
| Axis varies by scope | no | n/a | group defining attribute per family; context-aware: no public source | no, only names translate | no, must be global | no; tailoring overrides values per store | n/a |
| Attribute pool | shared | per EntityType | shared, global or context-aware | metafield definitions per resource type | shared, EAV | per ProductType | per Source |
| Contract | family | Specification + FieldSet + Completeness Group | Category-Level Attributes | none | attribute set | ProductType, immutable per product | card |
| Scope dimensions | channel and locale, value scope | locale value scope, channel structure | context, value scope with publish state | locale value scope, market as assortment and price | website, store group, store view | locale value scope, stores for assortment | destination language |
| Classification | trees, one per channel | ChannelNode trees | catalogs with trees | fixed taxonomy + flat collections | one root per store group | category tree, product selections | none native |
| Relations | association types, quantified | LinkType, any entity | one-way or two-way, attributes on relations | metafield references | related, up-sell, cross-sell | reference attributes | key-joins |
| Readiness | completeness per channel and locale | Completeness Groups | per category and product type, per context, advisory | none native | none native | none native | none native |

Mapping files also exist for Akeneo SDM, Pimcore, Salsify and (stub) Syndigo.
