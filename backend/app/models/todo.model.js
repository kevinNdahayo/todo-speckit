export default (sequelize, Sequelize) => {
  const Todo = sequelize.define("todo", {
    id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
    listId: { type: Sequelize.INTEGER, allowNull: false },
    title: { type: Sequelize.STRING(255), allowNull: false },
    completed: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
    userId: { type: Sequelize.INTEGER, allowNull: false },
    dueDate: { type: Sequelize.DATEONLY, allowNull: true, defaultValue: null },
  });

  return Todo;
};
