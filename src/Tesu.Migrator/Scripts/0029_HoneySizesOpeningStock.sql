/*
    Opening stock for the 125 g and 225 g jars added in 0028: 100 of each.

    The 400 g rows are left alone -- they carry real counts already.

    Only touches a size that is still at zero with no ledger history, so a
    count entered from admin before this ran is never overwritten. Each
    change writes its 'Restock' row to the ledger, like the admin endpoint.
*/

DECLARE @Opening TABLE (ProductId INT NOT NULL);

UPDATE i
SET    i.OnHand = 100, i.UpdatedAt = SYSUTCDATETIME()
OUTPUT inserted.ProductId INTO @Opening
FROM   dbo.Inventory i
JOIN   dbo.Products p ON p.ProductId = i.ProductId
WHERE  (p.Slug LIKE '%-125g' OR p.Slug LIKE '%-225g')
  AND  i.OnHand = 0
  AND  NOT EXISTS (SELECT 1 FROM dbo.InventoryMovements m WHERE m.ProductId = i.ProductId);

INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, Note, CreatedBy)
SELECT ProductId, 100, 'Restock', N'Opening stock for new size (0029)', 'system'
FROM   @Opening;
GO
